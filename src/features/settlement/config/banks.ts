export interface BankBrand {
  code: string
  logo: string | null
  from: string
  to: string
  monogram: string
}

// Gradient colours approximate each bank's brand palette (card background only).
const PALETTE: Record<string, readonly [string, string]> = {
  BCA: ['#0060af', '#003a70'],
  BRI: ['#00529c', '#003468'],
  BNI: ['#007a8c', '#004f5c'],
  MANDIRI: ['#003d79', '#00264d'],
  BSI: ['#00a39d', '#006b67'],
  CIMB: ['#8b0a1a', '#5a0510'],
  PERMATA: ['#1d4ed8', '#1e3a8a'],
  DANAMON: ['#e8590c', '#9a3412'],
  BTN: ['#0b5fa5', '#073d6b'],
  PANIN: ['#0073c6', '#004a80'],
  OCBC: ['#d71e28', '#8f1219'],
  MAYBANK: ['#e0a800', '#8a6a00'],
  BTPN: ['#0b7fb8', '#075279'],
  MEGA: ['#d97706', '#92400e'],
  BUKOPIN: ['#0e5ea8', '#093c6b'],
  DBS: ['#e11d2e', '#8c0f1b'],
  SINARMAS: ['#c8102e', '#7d0a1c'],
  BJB: ['#0f4c9c', '#0a3069'],
  JATIM: ['#1a5fb4', '#103c73'],
  JAGO: ['#f59e0b', '#b45309'],
  SEABANK: ['#ea580c', '#9a3412'],
  NEOCOMMERCE: ['#f5a300', '#a86f00'],
  MUAMALAT: ['#8a1538', '#560d23'],
  BCA_SYARIAH: ['#0a6cb5', '#06406e'],
}

export const BANK_CODES = Object.keys(PALETTE)

const FALLBACK: readonly [string, string] = ['#475569', '#1e293b']

const logoModules = import.meta.glob('../assets/banks/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

const logos: Record<string, string> = {}
for (const [path, url] of Object.entries(logoModules)) {
  const name = path
    .split('/')
    .pop()
    ?.replace(/\.svg$/, '')
  if (name) logos[name.toUpperCase()] = url
}

export function bankBrand(code: string): BankBrand {
  const key = (code ?? '').trim().toUpperCase()
  const [from, to] = PALETTE[key] ?? FALLBACK
  return {
    code: key,
    logo: logos[key] ?? null,
    from,
    to,
    monogram: key ? key.slice(0, 3) : '?',
  }
}

/** "******7890" -> "•••• 7890"; input without digits is returned unchanged. */
export function formatMaskedNumber(masked: string): string {
  const digits = masked.replace(/\D/g, '')
  return digits ? `•••• ${digits.slice(-4)}` : masked
}
