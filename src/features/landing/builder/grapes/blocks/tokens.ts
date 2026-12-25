/**
 * Shared color/spacing tokens + tiny HTML helpers for the static GrapesJS
 * section blocks (DESIGN.md: sky/teal palette, 16px card radius, 10-12px
 * button radius, clamp()-based section padding instead of media queries
 * since these are standalone inline-styled snippets).
 */
export type GrapesBlockCategory =
  | 'Bagian Utama'
  | 'Konversi & Harga'
  | 'Fitur & Kepercayaan'
  | 'Konten & Footer'
  | 'Animasi'
  | 'Tata Letak & Dasar'

export interface GrapesBlockDef {
  id: string
  label: string
  category: GrapesBlockCategory
  /** HTML string or a GrapesJS component definition. */
  content: string | Record<string, unknown>
  media?: string
}

export const COLOR = {
  sky: '#0EA5E9',
  skyLight: '#7DD3FC',
  teal: '#14B8A6',
  tealLight: '#2DD4BF',
  cyanNode: '#22D3EE',
  navy: '#0B1F3A',
  darkSurface: '#0F172A',
  darkSurfaceAlt: '#0B0F19',
  ink: '#191C1E',
  muted: '#475569',
  mutedOnDark: '#94A3B8',
  hairline: '#E0E3E5',
  hairlineOnDark: '#1E293B',
  surface: '#F7F9FB',
  white: '#FFFFFF',
  link: '#0058BE',
} as const

/** The one blue -> teal focal-accent gradient DESIGN.md allows per view. */
export const GRADIENT = `linear-gradient(100deg, ${COLOR.sky} 0%, ${COLOR.tealLight} 100%)`

export const SECTION_PAD = 'clamp(56px,8vw,96px) 24px'
export const SECTION_PAD_TIGHT = 'clamp(32px,5vw,56px) 24px'
export const CONTAINER = 'max-width:1120px;margin:0 auto'
export const CONTAINER_NARROW = 'max-width:760px;margin:0 auto'

export function icon(name: string): string {
  return `<span class="material-symbols-outlined" style="font-size:22px">${name}</span>`
}

const SVG_ICON_PATHS: Record<string, string> = {
  check: '<path d="M20 6 9 17l-5-5"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z"/>',
  location_on:
    '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  play_arrow: '<polygon points="6 4 20 12 6 20 6 4"/>',
}

/** Inline SVG icon safe across GrapesJS iframe, Shadow DOM, and backend SSR without external icon fonts. */
export function svgIcon(name: keyof typeof SVG_ICON_PATHS, size = 18): string {
  const path = SVG_ICON_PATHS[name] ?? SVG_ICON_PATHS.check
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;flex-shrink:0" aria-hidden="true">${path}</svg>`
}

const IMAGE_PLACEHOLDER_SRC =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 600'%3E%3Crect width='800' height='600' fill='%23f1f5f9'/%3E%3Crect x='24' y='24' width='752' height='552' rx='20' fill='none' stroke='%23cbd5e1' stroke-width='2' stroke-dasharray='8 8'/%3E%3Ctext x='400' y='308' text-anchor='middle' font-family='Inter,system-ui,sans-serif' font-size='22' fill='%2364748b'%3EKlik dua kali untuk ganti gambar%3C/text%3E%3C/svg%3E"

/** Real <img> placeholder so double-clicking in GrapesJS opens the Asset Manager. */
export function imagePlaceholder(alt = 'Klik dua kali untuk mengganti gambar'): string {
  return `<img src="${IMAGE_PLACEHOLDER_SRC}" alt="${alt}" style="display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:16px;border:1px solid ${COLOR.hairline}" />`
}

export function btnPrimary(label: string, href = '#'): string {
  return `<a href="${href}" style="display:inline-block;padding:14px 28px;border-radius:10px;background:${COLOR.sky};color:#fff;font-weight:700;text-decoration:none">${label}</a>`
}

export function btnOutline(label: string, href = '#', color: string = COLOR.sky): string {
  return `<a href="${href}" style="display:inline-block;padding:12px 24px;border-radius:10px;border:1.5px solid ${color};color:${color};font-weight:600;text-decoration:none">${label}</a>`
}

export function btnGhost(label: string, href = '#', color: string = COLOR.white): string {
  return `<a href="${href}" style="display:inline-block;padding:12px 24px;border-radius:10px;border:1.5px solid rgba(255,255,255,.35);color:${color};font-weight:600;text-decoration:none">${label}</a>`
}

/** The single detached "node" accent DESIGN.md allows per section — must mark something. */
export function node(color: string = COLOR.cyanNode, size = 10): string {
  return `<span style="display:inline-block;width:${size}px;height:${size}px;border-radius:999px;background:${color};flex-shrink:0"></span>`
}

export function eyebrow(text: string, color: string = COLOR.sky): string {
  return `<p style="font-size:14px;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:${color};margin:0 0 12px">${text}</p>`
}

export function avatarPlaceholder(size = 48): string {
  return `<div style="width:${size}px;height:${size}px;border-radius:999px;background:${COLOR.surface};border:1px solid ${COLOR.hairline}"></div>`
}
