import { describe, expect, it } from 'vitest'

import { routerFixture } from '@/features/mikrotik/testing/fixtures'
import { routerVpnVersion, vpnCleanupScript } from '@/features/mikrotik/utils/vpn-cleanup-script'

describe('vpnCleanupScript', () => {
  it('picks v7 when routeros_version starts with 7 or protocol is wireguard, else v6', () => {
    expect(
      routerVpnVersion(
        routerFixture({
          routeros_version: '6.49.10 (stable)',
          vpn: { protocol: 'openvpn', connected: true },
        }),
      ),
    ).toBe('v6')
    expect(
      routerVpnVersion(
        routerFixture({
          routeros_version: '7.8 (stable)',
          vpn: { protocol: 'openvpn', connected: true },
        }),
      ),
    ).toBe('v7')
    expect(
      routerVpnVersion(
        routerFixture({
          routeros_version: '',
          vpn: { protocol: 'wireguard', connected: false },
        }),
      ),
    ).toBe('v7')
    expect(
      routerVpnVersion(
        routerFixture({
          routeros_version: '',
          vpn: { protocol: 'openvpn', connected: false },
        }),
      ),
    ).toBe('v6')
  })

  it('v6 cleanup touches only zyad-vpn objects and omits wireguard commands', () => {
    const script = vpnCleanupScript(
      routerFixture({
        routeros_version: '6.49.10',
        vpn: { protocol: 'openvpn', connected: true },
      }),
    )
    expect(script).toContain('zyad-vpn')
    expect(script).toContain('RouterOS v6')
    expect(script).not.toContain('wireguard')
    for (const forbidden of ['/ip route', '/ip firewall nat', '/ip dns', '/ppp', 'zyad-managed']) {
      expect(script).not.toContain(forbidden)
    }
  })

  it('v7 cleanup touches only zyad-vpn objects and includes wireguard removal', () => {
    const script = vpnCleanupScript(
      routerFixture({
        routeros_version: '7.8',
        vpn: { protocol: 'wireguard', connected: true },
      }),
    )
    expect(script).toContain('zyad-vpn')
    expect(script).toContain('RouterOS v7')
    expect(script).toContain('/interface wireguard')
    for (const forbidden of ['/ip route', '/ip firewall nat', '/ip dns', '/ppp', 'zyad-managed']) {
      expect(script).not.toContain(forbidden)
    }
  })
})
