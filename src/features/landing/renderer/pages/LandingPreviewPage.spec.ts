import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('vue-router', () => ({
  useRoute: () => ({ params: {}, query: { pageId: 'p1', mode: 'draft' } }),
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('@/lib/http', () => ({ http: { get: vi.fn() } }))

const getPage = vi.fn()
const getDocument = vi.fn()
const getForms = vi.fn()
const getDefaultBranding = vi.fn()
const getMenus = vi.fn()
const getMenuItems = vi.fn()
const getPricingPlans = vi.fn()
vi.mock('@/features/landing/shared/api/landing.api', () => ({
  landingApi: {
    getPage: (...a: unknown[]) => getPage(...a),
    getDocument: (...a: unknown[]) => getDocument(...a),
    getForms: (...a: unknown[]) => getForms(...a),
    getDefaultBranding: (...a: unknown[]) => getDefaultBranding(...a),
    getMenus: (...a: unknown[]) => getMenus(...a),
    getMenuItems: (...a: unknown[]) => getMenuItems(...a),
    getPricingPlans: (...a: unknown[]) => getPricingPlans(...a),
  },
}))
const listListings = vi.fn()
const listOwnListings = vi.fn()
vi.mock('@/features/public/api/public-catalog.api', () => ({
  publicCatalogApi: {
    listListings: (...a: unknown[]) => listListings(...a),
    listOwnListings: (...a: unknown[]) => listOwnListings(...a),
  },
}))

import LandingPreviewPage from './LandingPreviewPage.vue'

describe('LandingPreviewPage — forms di preview admin', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    getPage.mockResolvedValue({ data: { id: 'p1', title: 'T', builder: 'grapesjs' } })
    getDocument.mockResolvedValue({ data: { html: '<div></div>', css: '' } })
    getDefaultBranding.mockResolvedValue({
      data: { company_name: 'Zyad Demo', logo_light_url: 'https://cdn.test/logo.png' },
    })
    getMenus.mockResolvedValue({
      data: [
        { id: 'm-head', location: 'header', is_active: true, name: 'Utama' },
        { id: 'm-foot', location: 'footer', is_active: true, name: 'Produk' },
      ],
    })
    getMenuItems.mockImplementation((menuId: string) =>
      Promise.resolve({
        data:
          menuId === 'm-head'
            ? [
                {
                  id: 'i1',
                  label: 'Harga',
                  link_type: 'anchor',
                  destination: '#harga',
                  is_enabled: true,
                  sort_order: 1,
                },
              ]
            : [
                {
                  id: 'i2',
                  label: 'Kontak',
                  link_type: 'anchor',
                  destination: '#kontak',
                  is_enabled: true,
                  sort_order: 1,
                },
              ],
      }),
    )
    getPricingPlans.mockResolvedValue({
      data: [
        {
          id: 'pl1',
          name: 'Starter',
          price_label: 'Rp 99.000',
          interval_label: '/bulan',
          description: 'Untuk tim kecil',
          features: ['1 Admin'],
          cta_label: 'Pilih',
          cta_url: '#kontak',
          is_featured: false,
          is_enabled: true,
          sort_order: 1,
        },
      ],
    })
    listListings.mockResolvedValue([])
    listOwnListings.mockResolvedValue([
      { id: 'cat1', name: 'SaaS', slug: 'saas', position: 1, listings: [] },
    ])
  })

  it('memuat form aktif beserta field-nya (urut sort_order) ke chrome.forms', async () => {
    getForms.mockResolvedValue({
      data: [
        {
          id: 'f1',
          is_active: true,
          submit_label: 'Kirim',
          success_message: 'Terima kasih',
          redirect_url: null,
          fields: [
            { key: 'email', type: 'email', label: 'Email', required: true, sort_order: 2 },
            { key: 'name', type: 'text', label: 'Nama', required: true, sort_order: 1 },
          ],
        },
        { id: 'f2', is_active: false, submit_label: 'x', success_message: '', fields: [] },
      ],
    })
    const wrapper = mount(LandingPreviewPage, {
      global: {
        stubs: {
          GrapesPageRenderer: {
            name: 'GrapesPageRenderer',
            props: ['html', 'css', 'chrome'],
            template: '<div />',
          },
          LandingPageRenderer: true,
          BaseButton: true,
        },
      },
    })
    await flushPromises()
    const renderer = wrapper.findComponent({ name: 'GrapesPageRenderer' })
    const chrome = renderer.props('chrome') as { forms: Array<{ id: string; fields: unknown[] }> }
    expect(chrome.forms.map((f) => f.id)).toEqual(['f1'])
    expect(chrome.forms[0]!.fields).toEqual([
      { key: 'name', type: 'text', label: 'Nama', placeholder: '', options: [], required: true },
      { key: 'email', type: 'email', label: 'Email', placeholder: '', options: [], required: true },
    ])
  })

  it('memuat branding, header/footer menu, pricingPlans, dan catalogCategories ke chrome', async () => {
    getForms.mockResolvedValue({ data: [] })
    const wrapper = mount(LandingPreviewPage, {
      global: {
        stubs: {
          GrapesPageRenderer: {
            name: 'GrapesPageRenderer',
            props: ['html', 'css', 'chrome'],
            template: '<div />',
          },
          LandingPageRenderer: true,
          BaseButton: true,
        },
      },
    })
    await flushPromises()
    const renderer = wrapper.findComponent({ name: 'GrapesPageRenderer' })
    const chrome = renderer.props('chrome') as {
      brand?: { name: string; logoUrl?: string }
      nav?: Array<{ label: string; href: string }>
      footer?: { brandName: string; columns: Array<{ title: string; links: unknown[] }> }
      pricingPlans?: Array<{ id: string; name: string }>
      catalogCategories?: Array<{ id: string }>
    }
    expect(chrome.brand).toEqual({ name: 'Zyad Demo', logoUrl: 'https://cdn.test/logo.png' })
    expect(chrome.nav).toEqual([{ label: 'Harga', href: '#harga' }])
    expect(chrome.footer?.brandName).toBe('Zyad Demo')
    expect(chrome.footer?.columns).toHaveLength(1)
    expect(chrome.pricingPlans?.map((p) => p.id)).toEqual(['pl1'])
    expect(chrome.catalogCategories?.map((c) => c.id)).toEqual(['cat1'])
  })
})
