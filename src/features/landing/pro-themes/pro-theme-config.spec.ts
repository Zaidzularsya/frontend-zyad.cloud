import { describe, expect, it } from 'vitest'
import {
  defaultProThemeConfig,
  normalizeWhatsAppDigits,
  parseProThemeConfig,
  PRO_THEME_CATALOG,
} from './pro-theme-config'

describe('pro-theme-config', () => {
  it('provides at least two engineered ISP Pro Themes', () => {
    expect(PRO_THEME_CATALOG.map((t) => t.key)).toEqual(['isp-pro-sky', 'isp-pro-navy'])
  })

  it('normalizes invalid theme_key and unsafe hex colors to safe defaults', () => {
    const cfg = parseProThemeConfig(
      {
        theme_key: 'evil-theme',
        accent_color: 'javascript:alert(1)',
        brand_name: 'Nusa Fiber',
        pricing_source: 'manual',
      },
      'Fallback ISP',
    )
    expect(cfg.theme_key).toBe('isp-pro-sky')
    expect(cfg.accent_color).toBe('#0058BE')
    expect(cfg.brand_name).toBe('Nusa Fiber')
    expect(cfg.pricing_source).toBe('manual')
  })

  it('preserves structured coverage areas, highlights, and FAQs on round-trip', () => {
    const base = defaultProThemeConfig('isp-pro-navy', 'GriyaNet')
    const parsed = parseProThemeConfig(base as unknown as Record<string, unknown>)
    expect(parsed.theme_key).toBe('isp-pro-navy')
    expect(parsed.brand_name).toBe('GriyaNet')
    expect(parsed.coverage_areas.length).toBeGreaterThan(0)
    expect(parsed.faqs.length).toBeGreaterThan(0)
  })

  it('normalizes Indonesian 08 numbers to 62 format for WhatsApp links', () => {
    expect(normalizeWhatsAppDigits('0896-5614-4397')).toBe('6289656144397')
    expect(normalizeWhatsAppDigits('+62 812 0000 1111')).toBe('6281200001111')
  })
})
