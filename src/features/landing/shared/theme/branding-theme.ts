import type { LandingBranding } from '@/features/landing/shared/types/landing.types'

/**
 * Shared site-wide theme tokens derived from `LandingBranding` (colors, typography, shape).
 * Injected identically into:
 *   1. GrapesJS editor canvas (live preview + saved branding)
 *   2. ShadowPageRenderer (published + draft preview)
 *   3. Backend SSR (`document_ssr.go`, mirrored in Go)
 *
 * Defaults follow DESIGN.md (sky-teal + deep navy, action blue #0058BE, Inter, no indigo).
 */

export interface SiteThemeTokens {
  primary: string
  accent: string
  surface: string
  surfaceAlt: string
  ink: string
  muted: string
  footerBg: string
  footerInk: string
  fontHeading: string
  fontBody: string
  radius: string
}

export interface SiteThemePreset {
  id: string
  name: string
  description: string
  tokens: SiteThemeTokens
}

export const DEFAULT_SITE_THEME: SiteThemeTokens = {
  primary: '#0058be',
  accent: '#0ea5e9',
  surface: '#ffffff',
  surfaceAlt: '#f7f9fb',
  ink: '#0b1f3a',
  muted: '#475569',
  footerBg: '#0b1f3a',
  footerInk: '#cbd5e1',
  fontHeading: 'Inter',
  fontBody: 'Inter',
  radius: '12px',
}

export const THEME_PRESETS: SiteThemePreset[] = [
  {
    id: 'zyad-sky',
    name: 'Sky Navy',
    description: 'Biru tegas, aksen sky-teal, dan navy profesional',
    tokens: { ...DEFAULT_SITE_THEME },
  },
  {
    id: 'clinic-emerald',
    name: 'Emerald Bersih',
    description: 'Hijau tenang dan latar terang untuk klinik & layanan',
    tokens: {
      primary: '#0f766e',
      accent: '#14b8a6',
      surface: '#ffffff',
      surfaceAlt: '#f0fdfa',
      ink: '#132a27',
      muted: '#4b5563',
      footerBg: '#132a27',
      footerInk: '#cbd5e1',
      fontHeading: 'Plus Jakarta Sans',
      fontBody: 'Inter',
      radius: '12px',
    },
  },
  {
    id: 'warm-editorial',
    name: 'Amber Hangat',
    description: 'Nuansa hangat dan serif editorial untuk kuliner & ritel',
    tokens: {
      primary: '#b45309',
      accent: '#d97706',
      surface: '#fffdf9',
      surfaceAlt: '#f7f3eb',
      ink: '#1c1917',
      muted: '#57534e',
      footerBg: '#1c1917',
      footerInk: '#d6d3d1',
      fontHeading: 'Merriweather',
      fontBody: 'DM Sans',
      radius: '8px',
    },
  },
  {
    id: 'minimal-slate',
    name: 'Slate Minimalis',
    description: 'Monokrom modern dengan aksen biru bersih untuk agensi',
    tokens: {
      primary: '#0f172a',
      accent: '#0284c7',
      surface: '#ffffff',
      surfaceAlt: '#f8fafc',
      ink: '#0f172a',
      muted: '#475569',
      footerBg: '#0f172a',
      footerInk: '#cbd5e1',
      fontHeading: 'DM Sans',
      fontBody: 'Inter',
      radius: '8px',
    },
  },
  {
    id: 'ocean-deep',
    name: 'Ocean Pro',
    description: 'Biru laut kuat untuk ISP, telekomunikasi, dan B2B',
    tokens: {
      primary: '#0369a1',
      accent: '#06b6d4',
      surface: '#ffffff',
      surfaceAlt: '#f0f9ff',
      ink: '#0c2238',
      muted: '#475569',
      footerBg: '#081729',
      footerInk: '#cbd5e1',
      fontHeading: 'Plus Jakarta Sans',
      fontBody: 'Inter',
      radius: '12px',
    },
  },
]

export interface FontOption {
  value: string
  label: string
  stack: string
  googleParam?: string
}

export const FONT_OPTIONS: FontOption[] = [
  {
    value: 'Inter',
    label: 'Inter (Modern & Rapi)',
    stack: "'Inter', 'Segoe UI', system-ui, sans-serif",
  },
  {
    value: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans (Tegas)',
    stack: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
    googleParam: 'Plus+Jakarta+Sans:wght@400;500;600;700;800',
  },
  {
    value: 'DM Sans',
    label: 'DM Sans (Bersih)',
    stack: "'DM Sans', 'Inter', system-ui, sans-serif",
    googleParam: 'DM+Sans:wght@400;500;600;700',
  },
  {
    value: 'Merriweather',
    label: 'Merriweather (Serif Editorial)',
    stack: "'Merriweather', Georgia, serif",
    googleParam: 'Merriweather:wght@400;700;900',
  },
  {
    value: 'System',
    label: 'Font Sistem (Paling Ringan)',
    stack: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  },
]

export const RADIUS_OPTIONS = [
  { value: '4px', label: 'Tajam (4px)' },
  { value: '8px', label: 'Ringkas (8px)' },
  { value: '12px', label: 'Standar (12px)' },
  { value: '18px', label: 'Lega (18px)' },
] as const

const SAFE_HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/
const SAFE_RADIUS_RE = /^(\d{1,2})px$/
const FONT_BY_VALUE = new Map(FONT_OPTIONS.map((f) => [f.value, f]))

export function safeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback
  const v = raw.trim()
  return SAFE_HEX_COLOR_RE.test(v) ? v : fallback
}

export function safeFontValue(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback
  const v = raw.trim()
  return FONT_BY_VALUE.has(v) ? v : fallback
}

export function safeRadiusValue(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback
  const m = SAFE_RADIUS_RE.exec(raw.trim())
  if (!m) return fallback
  const px = Number(m[1])
  if (Number.isNaN(px) || px < 0 || px > 32) return fallback
  return `${px}px`
}

export function fontStackFor(value: string): string {
  return FONT_BY_VALUE.get(value)?.stack ?? FONT_OPTIONS[0]!.stack
}

export function resolveSiteTheme(
  branding?: Partial<LandingBranding> | Record<string, unknown> | null,
): SiteThemeTokens {
  const b = (branding ?? {}) as Record<string, unknown>
  const colors = ((b.colors ?? b.Colors) as Record<string, unknown> | undefined) ?? {}
  const typography = ((b.typography ?? b.Typography) as Record<string, unknown> | undefined) ?? {}
  const shape = ((b.shape ?? b.Shape) as Record<string, unknown> | undefined) ?? {}

  return {
    primary: safeHexColor(colors.primary, DEFAULT_SITE_THEME.primary),
    accent: safeHexColor(colors.accent, DEFAULT_SITE_THEME.accent),
    surface: safeHexColor(colors.background ?? colors.surface, DEFAULT_SITE_THEME.surface),
    surfaceAlt: safeHexColor(
      colors.surface ?? colors.surface_alt ?? colors.surfaceAlt,
      DEFAULT_SITE_THEME.surfaceAlt,
    ),
    ink: safeHexColor(colors.text ?? colors.ink, DEFAULT_SITE_THEME.ink),
    muted: safeHexColor(colors.muted, DEFAULT_SITE_THEME.muted),
    footerBg: safeHexColor(
      colors.secondary ?? colors.footer_bg ?? colors.footerBg,
      DEFAULT_SITE_THEME.footerBg,
    ),
    footerInk: safeHexColor(colors.footer_ink ?? colors.footerInk, DEFAULT_SITE_THEME.footerInk),
    fontHeading: safeFontValue(
      typography.heading_font ?? typography.fontHeading,
      DEFAULT_SITE_THEME.fontHeading,
    ),
    fontBody: safeFontValue(
      typography.body_font ?? typography.fontBody,
      DEFAULT_SITE_THEME.fontBody,
    ),
    radius: safeRadiusValue(
      shape.button_radius ?? shape.card_radius ?? shape.radius,
      DEFAULT_SITE_THEME.radius,
    ),
  }
}

export function patchBrandingWithTheme(
  existing: Partial<LandingBranding> | null | undefined,
  tokens: SiteThemeTokens,
): Partial<LandingBranding> {
  return {
    colors: {
      ...(existing?.colors ?? {}),
      primary: tokens.primary,
      secondary: tokens.footerBg,
      accent: tokens.accent,
      background: tokens.surface,
      surface: tokens.surfaceAlt,
      text: tokens.ink,
      muted: tokens.muted,
    },
    typography: {
      ...(existing?.typography ?? {}),
      heading_font: tokens.fontHeading,
      body_font: tokens.fontBody,
    },
    shape: {
      ...(existing?.shape ?? {}),
      button_radius: tokens.radius,
      card_radius: tokens.radius,
    },
  }
}

/**
 * Generates CSS custom properties block safe for Shadow DOM, GrapesJS iframe, and SSR.
 * `:where(.zy-page, :root, body)` keeps specificity 0 so per-page CSS overrides cleanly.
 */
export function buildThemeCss(tokens: SiteThemeTokens): string {
  const headingStack = fontStackFor(tokens.fontHeading)
  const bodyStack = fontStackFor(tokens.fontBody)
  return `:where(.zy-page, :root, body) {
  --zy-primary: ${safeHexColor(tokens.primary, DEFAULT_SITE_THEME.primary)};
  --zy-accent: ${safeHexColor(tokens.accent, DEFAULT_SITE_THEME.accent)};
  --zy-surface: ${safeHexColor(tokens.surface, DEFAULT_SITE_THEME.surface)};
  --zy-surface-alt: ${safeHexColor(tokens.surfaceAlt, DEFAULT_SITE_THEME.surfaceAlt)};
  --zy-ink: ${safeHexColor(tokens.ink, DEFAULT_SITE_THEME.ink)};
  --zy-muted: ${safeHexColor(tokens.muted, DEFAULT_SITE_THEME.muted)};
  --zy-footer-bg: ${safeHexColor(tokens.footerBg, DEFAULT_SITE_THEME.footerBg)};
  --zy-footer-ink: ${safeHexColor(tokens.footerInk, DEFAULT_SITE_THEME.footerInk)};
  --zy-font-heading: ${headingStack};
  --zy-font-body: ${bodyStack};
  --zy-radius: ${safeRadiusValue(tokens.radius, DEFAULT_SITE_THEME.radius)};
  background: var(--zy-surface);
  color: var(--zy-ink);
  font-family: var(--zy-font-body);
}
:where(.zy-page) h1,
:where(.zy-page) h2,
:where(.zy-page) h3 {
  font-family: var(--zy-font-heading);
}`
}

/** Optional Google Fonts stylesheet URL when non-Inter Google font is selected. */
export function extraGoogleFontsUrl(tokens: SiteThemeTokens): string | null {
  const families = new Set<string>()
  for (const fontName of [tokens.fontHeading, tokens.fontBody]) {
    const param = FONT_BY_VALUE.get(fontName)?.googleParam
    if (param) families.add(`family=${param}`)
  }
  if (!families.size) return null
  return `https://fonts.googleapis.com/css2?${Array.from(families).join('&')}&display=swap`
}
