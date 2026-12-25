import { describe, expect, it } from 'vitest'

import {
  DEFAULT_SITE_THEME,
  buildThemeCss,
  extraGoogleFontsUrl,
  patchBrandingWithTheme,
  resolveSiteTheme,
} from './branding-theme'

describe('branding-theme', () => {
  it('returns DESIGN.md defaults when branding is empty', () => {
    expect(resolveSiteTheme(null)).toEqual(DEFAULT_SITE_THEME)
    expect(DEFAULT_SITE_THEME.primary).toBe('#0058be')
    expect(DEFAULT_SITE_THEME.accent).toBe('#0ea5e9')
  })

  it('reads Go BrandingColors / BrandingTypography / BrandingShape fields and rejects unsafe CSS values', () => {
    const theme = resolveSiteTheme({
      colors: {
        primary: '#0f766e',
        secondary: '#132a27',
        accent: '#14b8a6',
        background: '#fffdf9',
        surface: '#f0fdfa',
        text: 'red;}</style><script>alert(1)</script>',
      },
      typography: {
        heading_font: 'Plus Jakarta Sans',
        body_font: 'EvilFont; url(x)',
      },
      shape: {
        button_radius: '16px',
      },
    })

    expect(theme.primary).toBe('#0f766e')
    expect(theme.footerBg).toBe('#132a27')
    expect(theme.surface).toBe('#fffdf9')
    expect(theme.surfaceAlt).toBe('#f0fdfa')
    expect(theme.ink).toBe(DEFAULT_SITE_THEME.ink)
    expect(theme.fontHeading).toBe('Plus Jakarta Sans')
    expect(theme.fontBody).toBe('Inter')
    expect(theme.radius).toBe('16px')

    const css = buildThemeCss(theme)
    expect(css).toContain('--zy-primary: #0f766e;')
    expect(css).toContain('--zy-footer-bg: #132a27;')
    expect(css).toContain('--zy-radius: 16px;')
    expect(css).not.toContain('<script>')
    expect(extraGoogleFontsUrl(theme)).toContain('Plus+Jakarta+Sans')
  })

  it('round-trips patchBrandingWithTheme into resolveSiteTheme', () => {
    const target = {
      ...DEFAULT_SITE_THEME,
      primary: '#b45309',
      accent: '#d97706',
      footerBg: '#1c1917',
      fontHeading: 'Merriweather',
      fontBody: 'DM Sans',
      radius: '8px',
    }
    const patch = patchBrandingWithTheme({ colors: {}, typography: {}, shape: {} }, target)
    expect(resolveSiteTheme(patch)).toEqual(target)
  })
})
