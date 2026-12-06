import { describe, expect, it } from 'vitest'

import {
  languageLabel,
  languageOptions,
  timezoneLabel,
  timezoneOptions,
} from '@/features/profile/config/locale-options'

describe('locale-options', () => {
  it('appends an unknown timezone as an extra option', () => {
    const opts = timezoneOptions('Europe/Berlin')
    expect(opts).toHaveLength(4)
    expect(opts.map((o) => o.value)).toContain('Europe/Berlin')
  })
  it('does not duplicate a known timezone', () => {
    expect(timezoneOptions('Asia/Jakarta')).toHaveLength(3)
    expect(timezoneOptions('')).toHaveLength(3)
    expect(timezoneOptions('Asia/Jakarta')[0]?.label).toBe('WIB — Asia/Jakarta')
  })
  it('builds language options and labels', () => {
    expect(languageOptions('id')).toHaveLength(2)
    expect(languageOptions('fr')).toHaveLength(3)
    expect(languageLabel('id')).toBe('Indonesia')
    expect(languageLabel('en')).toBe('English')
    expect(languageLabel('fr')).toBe('fr')
    expect(languageLabel('')).toBe('')
    expect(timezoneLabel('Asia/Makassar')).toBe('WITA — Asia/Makassar')
    expect(timezoneLabel('X/Y')).toBe('X/Y')
  })
})
