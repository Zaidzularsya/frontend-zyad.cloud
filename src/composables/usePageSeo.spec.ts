import { afterEach, describe, expect, it } from 'vitest'

import { applyPageSeo, clearDynamicJsonLd, setRobotsMeta } from './usePageSeo'

describe('usePageSeo', () => {
  afterEach(() => {
    document.head.innerHTML = ''
    document.title = ''
  })

  it('sets title, description, canonical, Open Graph, Twitter Card, and JSON-LD', () => {
    applyPageSeo({
      title: 'Zyad Cloud | Platform ISP',
      description: 'Kelola RT/RW Net & MikroTik.',
      canonical: 'https://zyad.cloud/',
      ogImage: 'https://zyad.cloud/branding/og-image.png',
      jsonLd: [
        { '@context': 'https://schema.org', '@type': 'Organization', name: 'Zyad Cloud' },
        { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [] },
      ],
    })

    expect(document.title).toBe('Zyad Cloud | Platform ISP')
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      'Kelola RT/RW Net & MikroTik.',
    )
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://zyad.cloud/',
    )
    expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe(
      'Zyad Cloud | Platform ISP',
    )
    expect(document.head.querySelector('meta[name="twitter:card"]')?.getAttribute('content')).toBe(
      'summary_large_image',
    )
    expect(document.head.querySelectorAll('script[data-zyad-seo-ld]')).toHaveLength(2)

    clearDynamicJsonLd()
    expect(document.head.querySelectorAll('script[data-zyad-seo-ld]')).toHaveLength(0)
  })

  it('updates robots meta tag for private routes without duplicating elements', () => {
    setRobotsMeta('index, follow')
    setRobotsMeta('noindex, nofollow')
    const metas = document.head.querySelectorAll('meta[name="robots"]')
    expect(metas).toHaveLength(1)
    expect(metas[0]?.getAttribute('content')).toBe('noindex, nofollow')
  })
})
