import type { Router, RouterOsVersion } from '@/features/mikrotik/types'

const LINE_LENGTH = 150

function escapeRouterOsString(chunk: string): string {
  return chunk
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\$/g, '\\$')
    .replace(/\n/g, '\\n')
}

// Disalin dari internal/modules/mikrotik/service/vpn_script.go + vpnscript/cleanup.rsc.tmpl.
// Hanya menghapus objek ber-comment zyad-vpn, user/grup zyad-vpn-api, serta file/sertifikat CA.
function packPasteableScript(major: 6 | 7, body: string): string {
  const normalized = `${body.replace(/\n+$/, '')}\n`
  const lines = [':global zyS ""']
  for (const line of normalized.match(/[^\n]*\n/g) ?? []) {
    for (let i = 0; i < line.length; i += LINE_LENGTH) {
      lines.push(`:set zyS ($zyS . "${escapeRouterOsString(line.slice(i, i + LINE_LENGTH))}")`)
    }
  }
  lines.push(
    `{ :local zyT $zyS; :set zyS; :local zyVer [/system resource get version]; ` +
      `:if ([:pick $zyVer 0 1] != "${major}") do={ :error ("ZYAD: script ini untuk RouterOS v${major}, router ini " . $zyVer . ". Pilih versi yang sesuai di zyad lalu buat script baru.") }; ` +
      `:if ([:len $zyT] != ${normalized.length}) do={ :error "ZYAD: script tidak tertempel utuh. Salin lalu tempel ulang." }; ` +
      `[[:parse $zyT]] }`,
  )
  return `${lines.join('\n')}\n`
}

function cleanupBody(major: 6 | 7): string {
  const wireguardLines =
    major === 7
      ? [
          '/interface wireguard peers remove [find where comment="zyad-vpn"]',
          '/interface wireguard remove [find where comment="zyad-vpn"]',
        ]
      : []

  return [
    ':local zyApi [:pick [/ip service find where name="api"] 0]',
    ':local zyKey "address"',
    ':do { :local zyTry [/ip service get $zyApi available-from]; :set zyKey "available-from" } on-error={}',
    ':local zyKeep ""',
    ':local zyOwn 0',
    ':local zyAll 0',
    ':foreach zyItem in=[:toarray [/ip service get $zyApi $zyKey]] do={',
    '  :local zyText [:tostr $zyItem]',
    '  :if ([:len $zyText] > 0) do={',
    '    :set zyAll ($zyAll + 1)',
    '    :if (($zyText = "198.18.0.1") || ($zyText = "198.18.0.1/32") || ($zyText = "198.18.64.1") || ($zyText = "198.18.64.1/32")) do={',
    '      :set zyOwn ($zyOwn + 1)',
    '    } else={',
    '      :set zyKeep ($zyKeep . $zyText . ",")',
    '    }',
    '  }',
    '}',
    '/ip firewall filter remove [find where comment="zyad-vpn"]',
    '/user remove [find where comment="zyad-vpn"]',
    ':do { /user group remove [find where name="zyad-vpn-api"] } on-error={}',
    '/ip address remove [find where comment="zyad-vpn"]',
    ...wireguardLines,
    '/interface ovpn-client remove [find where comment="zyad-vpn"]',
    '/certificate remove [find where name~"^zyad-vpn-ca.txt"]',
    '/file remove [find where name~"^zyad-vpn-ca.txt"]',
    ':if ($zyOwn > 0) do={',
    '  :if ($zyOwn = $zyAll) do={',
    '    [[:parse ("/ip service set " . $zyApi . " disabled=yes " . $zyKey . "=\\"\\"")]]',
    '  } else={',
    '    [[:parse ("/ip service set " . $zyApi . " " . $zyKey . "=" . [:pick $zyKeep 0 ([:len $zyKeep] - 1)])]]',
    '  }',
    '}',
    ':put "ZYAD: pembersihan selesai. Semua objek zyad-vpn sudah dihapus dari router ini."',
  ].join('\n')
}

export function routerVpnVersion(
  router: Pick<Router, 'routeros_version' | 'vpn'>,
): RouterOsVersion {
  if (router.routeros_version?.startsWith('7') || router.vpn?.protocol === 'wireguard') {
    return 'v7'
  }
  return 'v6'
}

// True bila router memakai OpenVPN dan belum pernah terdeteksi versi RouterOS-nya
// (bisa v6 atau v7 cadangan OpenVPN), sehingga pengguna perlu memilih versi secara eksplisit.
export function routerVpnVersionUnknown(router: Pick<Router, 'routeros_version' | 'vpn'>): boolean {
  if (router.vpn?.protocol !== 'openvpn') return false
  const v = router.routeros_version ?? ''
  return !v.startsWith('6') && !v.startsWith('7')
}

export function vpnCleanupScriptForVersion(version: RouterOsVersion): string {
  const major = version === 'v7' ? 7 : 6
  return packPasteableScript(major, cleanupBody(major))
}

export function vpnCleanupScript(router: Pick<Router, 'routeros_version' | 'vpn'>): string {
  return vpnCleanupScriptForVersion(routerVpnVersion(router))
}
