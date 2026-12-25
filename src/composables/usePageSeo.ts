import { onBeforeUnmount, onMounted, watchEffect, type MaybeRefOrGetter, toValue } from 'vue'

export interface PageSeoInput {
  title: string
  description?: string
  canonical?: string
  robots?: string
  siteName?: string
  ogType?: 'website' | 'article'
  ogTitle?: string
  ogDescription?: string
  ogImage?: string
  ogImageAlt?: string
  ogLocale?: string
  twitterCard?: 'summary' | 'summary_large_image'
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>> | null
}

const DEFAULT_OG_IMAGE = 'https://zyad.cloud/branding/og-image.png'
const LD_ATTR = 'data-zyad-seo-ld'

function setMeta(attr: 'name' | 'property', key: string, value: string | undefined) {
  if (typeof document === 'undefined') return
  const clean = value?.trim()
  const selector = `meta[${attr}="${key}"]`
  const existing = document.head.querySelector<HTMLMetaElement>(selector)
  if (!clean) {
    return
  }
  if (existing) {
    existing.setAttribute('content', clean)
    return
  }
  const tag = document.createElement('meta')
  tag.setAttribute(attr, key)
  tag.setAttribute('content', clean)
  document.head.appendChild(tag)
}

function setCanonical(href: string | undefined) {
  if (typeof document === 'undefined') return
  const clean = href?.trim()
  if (!clean) return
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', clean)
}

function setJsonLd(payload: PageSeoInput['jsonLd']) {
  if (typeof document === 'undefined') return
  document.head.querySelectorAll(`script[${LD_ATTR}]`).forEach((el) => el.remove())
  if (!payload) return
  const items = Array.isArray(payload) ? payload : [payload]
  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.setAttribute(LD_ATTR, 'true')
    script.textContent = JSON.stringify(item)
    document.head.appendChild(script)
  }
}

export function clearDynamicJsonLd() {
  if (typeof document === 'undefined') return
  document.head.querySelectorAll(`script[${LD_ATTR}]`).forEach((el) => el.remove())
}

export function setRobotsMeta(content: string) {
  setMeta('name', 'robots', content)
}

export function currentCanonicalUrl(pathOverride?: string): string {
  if (typeof window === 'undefined') return 'https://zyad.cloud/'
  const origin = window.location.origin.replace(/\/+$/, '')
  const path = pathOverride ?? window.location.pathname
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${origin}${normalizedPath}`
}

export function applyPageSeo(input: PageSeoInput) {
  if (typeof document === 'undefined') return

  const title = input.title.trim()
  if (title) document.title = title

  const description = input.description?.trim()
  const canonical = input.canonical?.trim() || currentCanonicalUrl()
  const ogTitle = input.ogTitle?.trim() || title
  const ogDescription = input.ogDescription?.trim() || description
  const ogImage = input.ogImage?.trim() || DEFAULT_OG_IMAGE
  const siteName = input.siteName?.trim() || 'Zyad Cloud'
  const twitterCard = input.twitterCard ?? (ogImage ? 'summary_large_image' : 'summary')

  setMeta('name', 'description', description)
  setMeta('name', 'robots', input.robots?.trim() || 'index, follow')
  setCanonical(canonical)

  setMeta('property', 'og:type', input.ogType || 'website')
  setMeta('property', 'og:locale', input.ogLocale || 'id_ID')
  setMeta('property', 'og:site_name', siteName)
  setMeta('property', 'og:title', ogTitle)
  setMeta('property', 'og:description', ogDescription)
  setMeta('property', 'og:url', canonical)
  setMeta('property', 'og:image', ogImage)
  if (input.ogImageAlt) {
    setMeta('property', 'og:image:alt', input.ogImageAlt)
  }

  setMeta('name', 'twitter:card', twitterCard)
  setMeta('name', 'twitter:title', ogTitle)
  setMeta('name', 'twitter:description', ogDescription)
  setMeta('name', 'twitter:image', ogImage)

  if (input.jsonLd !== undefined) {
    setJsonLd(input.jsonLd)
  }
}

export function usePageSeo(source: MaybeRefOrGetter<PageSeoInput | null>) {
  const stop = watchEffect(() => {
    const val = toValue(source)
    if (val) applyPageSeo(val)
  })

  // Re-apply onMounted so route-level SEO always wins over router.afterEach title defaults.
  onMounted(() => {
    const val = toValue(source)
    if (val) applyPageSeo(val)
  })

  onBeforeUnmount(() => {
    stop()
    clearDynamicJsonLd()
  })
}
