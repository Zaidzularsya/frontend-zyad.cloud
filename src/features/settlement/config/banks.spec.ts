import { describe, expect, it } from 'vitest'
import { BANK_CODES, bankBrand, formatMaskedNumber } from './banks'

// Same directory the config globs; keeps the "which logos exist" truth in the file system.
const files = import.meta.glob('../assets/banks/*.svg', { eager: true, query: '?url' })
const codesWithFile = new Set(
  Object.keys(files).map((p) => p.split('/').pop()!.replace('.svg', '').toUpperCase()),
)

describe('bankBrand', () => {
  it('knows the 24 supported bank codes', () => {
    expect(BANK_CODES).toHaveLength(24)
  })

  it.each([...BANK_CODES])('%s: logo is set iff an svg file exists', (code) => {
    const brand = bankBrand(code)
    if (codesWithFile.has(code)) expect(brand.logo).toBeTruthy()
    else expect(brand.logo).toBeNull()
    expect(brand.from).toMatch(/^#[0-9a-f]{6}$/i)
    expect(brand.to).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it('has at least one real logo bundled', () => {
    expect(codesWithFile.size).toBeGreaterThan(0)
    expect(codesWithFile.has('BCA')).toBe(true)
  })

  it('falls back to slate and a 3-letter monogram for unknown codes', () => {
    expect(bankBrand('XYZ')).toEqual({
      code: 'XYZ',
      logo: null,
      from: '#475569',
      to: '#1e293b',
      monogram: 'XYZ',
    })
    expect(bankBrand('abcdef').monogram).toBe('ABC')
  })

  it('uses "?" for an empty code', () => {
    expect(bankBrand('').monogram).toBe('?')
    expect(bankBrand('').logo).toBeNull()
  })

  it('is case-insensitive for known codes', () => {
    expect(bankBrand('bca').from).toBe(bankBrand('BCA').from)
  })
})

describe('formatMaskedNumber', () => {
  it('keeps the last 4 digits', () => {
    expect(formatMaskedNumber('******7890')).toBe('•••• 7890')
    expect(formatMaskedNumber('1234 5678 9012')).toBe('•••• 9012')
  })
  it('returns input unchanged when there are no digits', () => {
    expect(formatMaskedNumber('****')).toBe('****')
    expect(formatMaskedNumber('')).toBe('')
  })
})
