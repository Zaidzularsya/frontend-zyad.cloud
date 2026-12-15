export interface BankBrand {
  code: string
  logo: string | null
  from: string
  to: string
  monogram: string
  /** Text/icon tone on the card gradient, chosen for WCAG AA contrast. */
  text: 'light' | 'dark'
}

// Bright brands (yellow/orange) use light stops so dark card text passes AA; see pickCardText.
// Gradient colours approximate each bank's brand palette (card background only).
const PALETTE: Record<string, readonly [string, string]> = {
  BCA: ['#0060af', '#003a70'],
  BRI: ['#00529c', '#003468'],
  BNI: ['#007a8c', '#004f5c'],
  MANDIRI: ['#003d79', '#00264d'],
  BSI: ['#00857f', '#005c58'],
  CIMB: ['#8b0a1a', '#5a0510'],
  PERMATA: ['#1d4ed8', '#1e3a8a'],
  DANAMON: ['#fb923c', '#f97316'],
  BTN: ['#0b5fa5', '#073d6b'],
  PANIN: ['#0073c6', '#004a80'],
  OCBC: ['#d71e28', '#8f1219'],
  MAYBANK: ['#facc15', '#eab308'],
  BTPN: ['#0a6a9c', '#075279'],
  MEGA: ['#fbbf24', '#f59e0b'],
  BUKOPIN: ['#0e5ea8', '#093c6b'],
  DBS: ['#e11d2e', '#8c0f1b'],
  SINARMAS: ['#c8102e', '#7d0a1c'],
  BJB: ['#0f4c9c', '#0a3069'],
  JATIM: ['#1a5fb4', '#103c73'],
  JAGO: ['#fbbf24', '#f59e0b'],
  SEABANK: ['#fb923c', '#f97316'],
  NEOCOMMERCE: ['#fcd34d', '#f5a300'],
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

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  const lin = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

/** Hex values used by BankCard for light / dark text (white, gray-900). */
export const CARD_TEXT_HEX = { light: '#ffffff', dark: '#111827' } as const

/** White text only when it reaches 4.5:1 against the lighter gradient stop; otherwise dark text. */
export function pickCardText(from: string, to: string): 'light' | 'dark' {
  const lighter = luminance(from) >= luminance(to) ? from : to
  return contrastRatio(CARD_TEXT_HEX.light, lighter) >= 4.5 ? 'light' : 'dark'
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
    text: pickCardText(from, to),
  }
}

/** "******7890" -> "•••• 7890"; input without digits is returned unchanged. */
export function formatMaskedNumber(masked: string): string {
  const digits = masked.replace(/\D/g, '')
  return digits ? `•••• ${digits.slice(-4)}` : masked
}
