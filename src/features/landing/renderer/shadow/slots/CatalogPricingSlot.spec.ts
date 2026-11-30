import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref, type Ref } from 'vue'

import type {
  PublicListing,
  PublicListingCategory,
  PublicListingVariant,
} from '@/features/public/api/public-catalog.api'

import { LANDING_PAGE_CONTEXT } from '../page-context'

const push = vi.fn()
const listListings = vi.fn()
const listTenantCatalog = vi.fn()
const authState = { isAuthenticated: false }

vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => authState }))
vi.mock('@/features/public/api/public-catalog.api', () => ({
  publicCatalogApi: { listListings: (...a: unknown[]) => listListings(...a) },
}))
vi.mock('@/features/public/api/tenant-checkout.api', () => ({
  tenantCheckoutApi: { listCatalog: (...a: unknown[]) => listTenantCatalog(...a) },
}))

import CatalogPricingSlot from './CatalogPricingSlot.vue'

function variant(over: Partial<PublicListingVariant>): PublicListingVariant {
  return {
    product_id: 'p1',
    sku: 'S',
    charge_type: 'recurring',
    billing_frequency: 'monthly',
    payment_timing: 'prepaid',
    currency: 'IDR',
    base_price: '100000',
    tax_percent: '0',
    price_with_tax: '100000',
    checkout_enabled: true,
    ...over,
  }
}

function listing(over: Partial<PublicListing>): PublicListing {
  return {
    code: 'freelancer',
    name: 'Freelancer',
    order: 1,
    benefits: [{ label: '3 halaman' }],
    variants: [
      variant({}),
      variant({ product_id: 'p1y', billing_frequency: 'annual', price_with_tax: '1000000' }),
    ],
    ...over,
  }
}

function category(id: string, over: Partial<PublicListingCategory> = {}): PublicListingCategory {
  return {
    id,
    name: `Kat ${id}`,
    position: 1,
    listings: [listing({})],
    ...over,
  }
}

const monthlyOnly = (code: string, name: string): PublicListing =>
  listing({ code, name, variants: [variant({ product_id: `${code}-m` })] })

function ctxFor(orgType = 'platform', orgTypeRef?: Ref<string>) {
  return {
    orgType: orgTypeRef ?? computed(() => orgType),
    interest: ref(''),
    scrollToId: vi.fn(),
    registerLeadPopup: vi.fn(() => () => {}),
    openLeadPopup: vi.fn(() => false),
    overlayTarget: ref<HTMLElement | null>(null),
  }
}

function mountSlot(config: unknown = {}, ctx = ctxFor()) {
  const w = mount(CatalogPricingSlot, {
    props: {
      host: document.createElement('div'),
      chrome: {},
      dataset: { zyadConfig: JSON.stringify(config) },
    },
    global: { provide: { [LANDING_PAGE_CONTEXT as symbol]: ctx } },
  })
  return { w, ctx }
}

beforeEach(() => {
  push.mockReset()
  listListings.mockReset()
  listTenantCatalog.mockReset()
  authState.isAuthenticated = false
})

describe('CatalogPricingSlot', () => {
  it('does not fetch anything when the org type is unknown', async () => {
    listListings.mockResolvedValue([category('c1')])
    const { w } = mountSlot({}, ctxFor(''))
    await flushPromises()
    expect(listListings).not.toHaveBeenCalled()
    expect(listTenantCatalog).not.toHaveBeenCalled()
    expect(w.html()).not.toContain('zy-slot-catalog-pricing')
  })

  it('platform host keeps using the platform listing, never the tenant catalog', async () => {
    listListings.mockResolvedValue([category('c1')])
    mountSlot({}, ctxFor('platform'))
    await flushPromises()
    expect(listListings).toHaveBeenCalledTimes(1)
    expect(listTenantCatalog).not.toHaveBeenCalled()
  })

  it('tenant host loads tenant-catalog and links the CTA to /checkout/:id (no auth redirect)', async () => {
    listTenantCatalog.mockResolvedValue([category('c1')])
    const { w } = mountSlot({}, ctxFor('customer'))
    await flushPromises()
    expect(listListings).not.toHaveBeenCalled()
    expect(listTenantCatalog).toHaveBeenCalledTimes(1)
    await w.find('button.zy-slot-catalog-pricing__cta').trigger('click')
    expect(push).toHaveBeenLastCalledWith('/checkout/p1')
    authState.isAuthenticated = true
    await w.find('button.zy-slot-catalog-pricing__cta').trigger('click')
    expect(push).toHaveBeenLastCalledWith('/checkout/p1')
  })

  it('tenant host: checkout_enabled=false never links to /checkout/:id', async () => {
    const off = listing({ variants: [variant({ product_id: 'off', checkout_enabled: false })] })
    listTenantCatalog.mockResolvedValue([category('c1', { listings: [off] })])
    const { w } = mountSlot({}, ctxFor('customer'))
    await flushPromises()
    await w.find('button.zy-slot-catalog-pricing__cta').trigger('click')
    expect(push).not.toHaveBeenCalledWith('/checkout/off')
  })

  it('tenant host: non-checkout variants fall back to contact, never platform register', async () => {
    const free = listing({
      variants: [variant({ product_id: 'z', price_with_tax: '0', base_price: '0' })],
    })
    listTenantCatalog.mockResolvedValue([category('c1', { listings: [free] })])
    const { w, ctx } = mountSlot({}, ctxFor('customer'))
    await flushPromises()
    await w.find('button.zy-slot-catalog-pricing__cta').trigger('click')
    expect(push).not.toHaveBeenCalledWith('/auth/register')
    expect(ctx.scrollToId).toHaveBeenCalledWith('konsultasi')
  })

  it('renders tabs only with more than one category', async () => {
    listListings.mockResolvedValue([category('c1')])
    const one = mountSlot()
    await flushPromises()
    expect(one.w.find('[role="tablist"]').exists()).toBe(false)

    listListings.mockResolvedValue([category('c1'), category('c2', { position: 2 })])
    const two = mountSlot()
    await flushPromises()
    const tabs = two.w.findAll('[role="tab"]')
    expect(tabs).toHaveLength(2)
    expect(tabs[0]!.attributes('aria-selected')).toBe('true')
  })

  it('falls back to all categories when configured ids are gone', async () => {
    listListings.mockResolvedValue([category('c1'), category('c2', { position: 2 })])
    const { w } = mountSlot({ categoryIds: ['gone'] })
    await flushPromises()
    expect(w.findAll('[role="tab"]')).toHaveLength(2)
  })

  it('renders nothing when there are no public categories at all', async () => {
    listListings.mockResolvedValue([category('c1', { listings: [] })])
    const { w } = mountSlot()
    await flushPromises()
    expect(w.html()).not.toContain('zy-slot-catalog-pricing')
  })

  it('hides frequency toggle and savings when only monthly exists', async () => {
    listListings.mockResolvedValue([category('c1', { listings: [monthlyOnly('a', 'A')] })])
    const { w } = mountSlot()
    await flushPromises()
    expect(w.find('[aria-pressed]').exists()).toBe(false)
    expect(w.text()).not.toContain('Hemat')
  })

  it('shows "Hemat s.d. 17%" on the toggle and per-card badge when yearly selected', async () => {
    listListings.mockResolvedValue([category('c1')])
    const { w } = mountSlot()
    await flushPromises()
    expect(w.text()).toContain('Hemat s.d. 17%')
    expect(w.text()).not.toContain('Hemat 17%')
    const yearly = w.findAll('[aria-pressed]').find((b) => b.text().includes('Tahunan'))!
    await yearly.trigger('click')
    expect(yearly.attributes('aria-pressed')).toBe('true')
    expect(w.text()).toContain('Hemat 17%')
  })

  it('checkout CTA: guest → /auth/register?redirect=…, logged-in → /app/checkout?product=p1', async () => {
    listListings.mockResolvedValue([category('c1')])
    const { w } = mountSlot()
    await flushPromises()
    await w.find('button.zy-slot-catalog-pricing__cta').trigger('click')
    expect(push).toHaveBeenLastCalledWith(
      `/auth/register?redirect=${encodeURIComponent('/app/checkout?product=p1')}`,
    )
    authState.isAuthenticated = true
    await w.find('button.zy-slot-catalog-pricing__cta').trigger('click')
    expect(push).toHaveBeenLastCalledWith('/app/checkout?product=p1')
  })

  it('contact CTA sets interest "Small Business · Tahunan" and scrolls to konsultasi', async () => {
    const sb = listing({
      code: 'sb',
      name: 'Small Business',
      variants: [
        variant({ product_id: 'sb-m', checkout_enabled: false }),
        variant({
          product_id: 'sb-y',
          billing_frequency: 'annual',
          price_with_tax: '1000000',
          checkout_enabled: false,
        }),
      ],
    })
    listListings.mockResolvedValue([category('c1', { listings: [sb] })])
    const { w, ctx } = mountSlot()
    await flushPromises()
    await w
      .findAll('[aria-pressed]')
      .find((b) => b.text().includes('Tahunan'))!
      .trigger('click')
    await w
      .find(
        '.zy-slot-catalog-pricing__card a.zy-slot-catalog-pricing__cta, .zy-slot-catalog-pricing__card button.zy-slot-catalog-pricing__cta',
      )
      .trigger('click')
    expect(ctx.interest.value).toBe('Small Business · Tahunan')
    expect(ctx.scrollToId).toHaveBeenCalledWith('konsultasi')
  })

  it('Hubungi sales sets interest and opens the popup when present', async () => {
    listListings.mockResolvedValue([category('c1')])
    const ctx = ctxFor()
    ctx.openLeadPopup.mockReturnValue(true)
    const { w } = mountSlot({}, ctx)
    await flushPromises()
    await w
      .find('.zy-slot-catalog-pricing__card--enterprise .zy-slot-catalog-pricing__cta')
      .trigger('click')
    expect(ctx.interest.value).toBe('Enterprise / Business')
    expect(ctx.openLeadPopup).toHaveBeenCalledTimes(1)
    expect(ctx.scrollToId).not.toHaveBeenCalled()
  })

  it('only #konsultasi may open the popup; other anchors scroll', async () => {
    listListings.mockResolvedValue([category('c1')])
    const ctx = ctxFor()
    ctx.openLeadPopup.mockReturnValue(true)
    const { w } = mountSlot({ contactHref: '#harga' }, ctx)
    await flushPromises()
    await w
      .find('.zy-slot-catalog-pricing__card--enterprise .zy-slot-catalog-pricing__cta')
      .trigger('click')
    expect(ctx.openLeadPopup).not.toHaveBeenCalled()
    expect(ctx.scrollToId).toHaveBeenCalledWith('harga')
  })

  it('enterprise card uses its title as interest', async () => {
    listListings.mockResolvedValue([category('c1')])
    const { w, ctx } = mountSlot()
    await flushPromises()
    await w
      .find('.zy-slot-catalog-pricing__card--enterprise .zy-slot-catalog-pricing__cta')
      .trigger('click')
    expect(ctx.interest.value).toBe('Enterprise / Business')
    expect(ctx.scrollToId).toHaveBeenCalledWith('konsultasi')
  })

  it('shows error state with contact button when the API fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    listListings.mockRejectedValue(new Error('boom'))
    const { w, ctx } = mountSlot()
    await flushPromises()
    expect(w.text()).toContain('Harga belum dapat dimuat.')
    const btn = w.find('.zy-slot-catalog-pricing__error .zy-slot-catalog-pricing__cta')
    expect(btn.text()).toBe('Hubungi sales')
    await btn.trigger('click')
    expect(ctx.scrollToId).toHaveBeenCalledWith('konsultasi')
  })

  // Pratinjau admin / galeri template memberi orgType 'customer' di host PLATFORM: backend
  // menjawab 404 TENANT_CATALOG_NOT_FOUND. Itu katalog kosong, bukan galat: blok disembunyikan.
  it('tenant catalog 404 is treated as an empty listing (block hidden, no error state)', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    listTenantCatalog.mockRejectedValue({
      isAxiosError: true,
      response: { status: 404, data: { code: 'TENANT_CATALOG_NOT_FOUND' } },
    })
    const { w } = mountSlot({}, ctxFor('customer'))
    await flushPromises()
    expect(listTenantCatalog).toHaveBeenCalledTimes(1)
    expect(w.text()).not.toContain('Harga belum dapat dimuat.')
    expect(w.html()).not.toContain('zy-slot-catalog-pricing')
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('tenant catalog non-404 failure still shows the error state', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    listTenantCatalog.mockRejectedValue({ isAxiosError: true, response: { status: 500 } })
    const { w } = mountSlot({}, ctxFor('customer'))
    await flushPromises()
    expect(w.text()).toContain('Harga belum dapat dimuat.')
  })

  it('shows the first 6 benefits and toggles the rest', async () => {
    const benefits = Array.from({ length: 9 }, (_, i) => ({ label: `Fitur ${i + 1}` }))
    listListings.mockResolvedValue([category('c1', { listings: [listing({ benefits })] })])
    const { w } = mountSlot()
    await flushPromises()
    const card = () => w.findAll('.zy-slot-catalog-pricing__card')[0]!
    const items = () =>
      card()
        .findAll('.zy-slot-catalog-pricing__points li')
        .map((li) => li.text())
    expect(items()).toEqual(benefits.slice(0, 6).map((b) => b.label))
    const more = w.find('.zy-slot-catalog-pricing__more')
    expect(more.text()).toBe('Lihat semua fitur (9)')
    expect(more.attributes('aria-expanded')).toBe('false')
    expect(more.attributes('aria-controls')).toBe(
      card().find('.zy-slot-catalog-pricing__points').attributes('id'),
    )
    await more.trigger('click')
    expect(items()).toHaveLength(9)
    expect(more.attributes('aria-expanded')).toBe('true')
    expect(more.text()).toBe('Sembunyikan fitur')
  })

  it('has no benefit toggle when a card has 6 benefits or fewer', async () => {
    const benefits = Array.from({ length: 6 }, (_, i) => ({ label: `Fitur ${i + 1}` }))
    listListings.mockResolvedValue([category('c1', { listings: [listing({ benefits })] })])
    const { w } = mountSlot()
    await flushPromises()
    const card = w.findAll('.zy-slot-catalog-pricing__card')[0]!
    expect(card.findAll('.zy-slot-catalog-pricing__points li')).toHaveLength(6)
    expect(w.find('.zy-slot-catalog-pricing__more').exists()).toBe(false)
  })

  it('loads once when orgType becomes platform after mount', async () => {
    listListings.mockResolvedValue([category('c1')])
    const orgType = ref('')
    const { w } = mountSlot({}, ctxFor('', orgType))
    await flushPromises()
    expect(listListings).not.toHaveBeenCalled()
    expect(w.html()).not.toContain('zy-slot-catalog-pricing')
    orgType.value = 'platform'
    await nextTick()
    await flushPromises()
    expect(listListings).toHaveBeenCalledTimes(1)
    expect(w.findAll('article').length).toBeGreaterThan(0)
    orgType.value = 'customer'
    await nextTick()
    orgType.value = 'platform'
    await flushPromises()
    expect(listListings).toHaveBeenCalledTimes(1)
  })

  describe('contact destination', () => {
    const assign = vi.fn()
    const realLocation = window.location

    beforeEach(() => {
      assign.mockReset()
      vi.stubGlobal('location', { assign })
    })
    afterEach(() => {
      vi.stubGlobal('location', realLocation)
    })

    async function clickEnterprise(contactHref: string) {
      listListings.mockResolvedValue([category('c1')])
      const { w, ctx } = mountSlot({ contactHref })
      await flushPromises()
      await w
        .find('.zy-slot-catalog-pricing__card--enterprise .zy-slot-catalog-pricing__cta')
        .trigger('click')
      return ctx
    }

    it('internal path uses router.push', async () => {
      await clickEnterprise('/kontak')
      expect(push).toHaveBeenCalledWith('/kontak')
      expect(assign).not.toHaveBeenCalled()
    })

    it.each(['https://example.com/x', 'mailto:sales@example.com', 'tel:+62211234'])(
      '%s navigates via window.location.assign',
      async (href) => {
        const ctx = await clickEnterprise(href)
        expect(assign).toHaveBeenCalledWith(href)
        expect(push).not.toHaveBeenCalled()
        expect(ctx.scrollToId).not.toHaveBeenCalled()
      },
    )
  })
})
