import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

import { useAuthStore } from '@/stores/auth.store'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SubscriptionView } from '@/features/customer/api/self-serve.api'

const push = vi.fn()
const subscription = vi.fn()
const listListings = vi.fn()
const summary = vi.fn()
const route = { hash: '' }

vi.mock('vue-router', () => ({ useRouter: () => ({ push }), useRoute: () => route }))
vi.mock('@/features/entitlements/api/entitlements.api', () => ({
  entitlementsApi: { summary: () => summary() },
}))
vi.mock('@/features/customer/api/self-serve.api', () => ({
  selfServeApi: { subscription: () => subscription() },
}))
vi.mock('@/features/public/api/public-catalog.api', () => ({
  publicCatalogApi: { listListings: () => listListings() },
}))

import SubscriptionPage from './SubscriptionPage.vue'

const base: SubscriptionView = {
  status: 'active',
  product: { name: 'Starter', sku: 'STARTER', frequency: 'monthly' },
  contract_number: 'CTR-1',
  next_invoice_date: '2026-10-29',
  overdue_days: 0,
  suspend_in_days: null,
  features: [{ feature_key: 'user.max', value: 5, label: '5 pengguna' }],
  invoices: [
    {
      number: 'INV-1',
      status: 'paid',
      total: '333000.00',
      period_label: '',
      due_date: '2026-10-12',
      url: 'https://x/i/1',
    },
    {
      number: 'INV-2',
      status: 'issued',
      total: '333000.00',
      period_label: '',
      due_date: '2026-11-12',
      url: 'https://x/i/2',
    },
    {
      number: 'INV-3',
      status: 'overdue',
      total: '333000.00',
      period_label: '',
      due_date: '2026-09-12',
      url: 'https://x/i/3',
    },
    {
      number: 'INV-4',
      status: 'void',
      total: '333000.00',
      period_label: '',
      due_date: '',
      url: '',
    },
  ],
}

const listing = {
  id: 'c1',
  name: 'Paket',
  position: 1,
  listings: [
    {
      code: 'starter',
      name: 'Starter',
      order: 1,
      benefits: [{ label: '5 pengguna' }],
      variants: [
        {
          product_id: 'p-m',
          billing_frequency: 'monthly',
          checkout_enabled: true,
          price_with_tax: '100000',
          currency: 'IDR',
        },
      ],
    },
  ],
}

const quota = (over: Record<string, unknown> = {}) => ({
  feature_key: 'crm.max_contacts',
  module: 'crm',
  name: 'Maks. contact',
  state: 'quota',
  limit: 100,
  used: 10,
  remaining: 90,
  reset_strategy: 'never',
  at_limit: false,
  ...over,
})

let pinia = createPinia()
function grantBills(granted: boolean) {
  setActivePinia(pinia)
  useAuthStore().user = {
    permissions: granted ? ['organization.billing.read'] : [],
  } as never
}

async function mountPage(view: SubscriptionView) {
  subscription.mockResolvedValue(view)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = mount(SubscriptionPage, {
    attachTo: document.body,
    global: {
      plugins: [pinia, [VueQueryPlugin, { queryClient: client }]],
      stubs: { RouterLink: { props: ['to'], template: '<a :href="to.name"><slot /></a>' } },
    },
  })
  await flushPromises()
  return wrapper
}

describe('SubscriptionPage', () => {
  beforeEach(() => {
    push.mockReset()
    subscription.mockReset()
    listListings.mockReset()
    summary.mockReset()
    summary.mockResolvedValue([quota()])
    listListings.mockResolvedValue([listing])
    route.hash = ''
    pinia = createPinia()
    grantBills(true)
    document.body.innerHTML = ''
  })

  it('menampilkan judul gabungan, banner, paket, fitur; tanpa tabel invoice', async () => {
    const wrapper = await mountPage(base)
    expect(wrapper.text()).toContain('Langganan & pemakaian')
    expect(wrapper.get('[data-testid="subscription-banner"]').text()).toContain('Aktif')
    expect(wrapper.get('[data-testid="subscription-product"]').text()).toBe('Starter')
    expect(wrapper.text()).toContain('5 pengguna')
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.find('[data-testid="pay-link"]').exists()).toBe(false)
    expect(wrapper.find('#pemakaian').exists()).toBe(true)
  })

  it('baris tagihan berikutnya mengarah ke halaman Tagihan', async () => {
    const wrapper = await mountPage(base)
    expect(wrapper.get('[data-testid="next-invoice"]').text()).toContain('29 Okt 2026')
    expect(wrapper.get('[data-testid="see-bills"]').attributes('href')).toBe('billing-bills')

    wrapper.unmount()
    grantBills(false)
    const noPerm = await mountPage(base)
    expect(noPerm.find('[data-testid="see-bills"]').exists()).toBe(false)
    expect(noPerm.find('[data-testid="next-invoice"]').exists()).toBe(true)
    noPerm.unmount()
    grantBills(true)

    const none = await mountPage({ ...base, next_invoice_date: '' })
    expect(none.find('[data-testid="next-invoice"]').exists()).toBe(false)
  })

  it('free: Bandingkan paket tampil langsung, "Pilih" membuka picker dengan plan terpilih', async () => {
    const wrapper = await mountPage({ ...base, status: 'free', product: null, invoices: [] })
    expect(wrapper.find('[data-testid="plan-compare"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="compare-toggle"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="plan-hero"]').text()).toContain('Pilih paket')
    await wrapper.get('[data-testid="plan-select-starter"]').trigger('click')
    await flushPromises()
    document.body.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(push).toHaveBeenCalledWith('/app/checkout?product=p-m')
  })

  it('paket berbayar: Bandingkan paket di balik "Lihat paket lain"; tombol Upgrade paket', async () => {
    const wrapper = await mountPage(base)
    expect(wrapper.get('[data-testid="plan-hero"]').text()).toContain('Upgrade paket')
    expect(wrapper.find('[data-testid="plan-compare"]').exists()).toBe(false)
    await wrapper.get('[data-testid="compare-toggle"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="plan-compare"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('Rp')
  })

  it('Pilih paket di hero → picker → checkout', async () => {
    const wrapper = await mountPage({ ...base, status: 'free', product: null, invoices: [] })
    await wrapper.get('[data-testid="plan-pick"]').trigger('click')
    await flushPromises()
    const planButton = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Starter'),
    ) as HTMLButtonElement
    planButton.click()
    await flushPromises()
    document.body.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(push).toHaveBeenCalledWith('/app/checkout?product=p-m')
  })

  it('katalog tanpa paket yang bisa dibeli → toggle disembunyikan', async () => {
    listListings.mockResolvedValue([])
    const wrapper = await mountPage(base)
    await wrapper.get('[data-testid="compare-toggle"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="compare-toggle"]').exists()).toBe(false)
  })

  it('katalog gagal → Bandingkan paket disembunyikan, halaman tetap jalan', async () => {
    listListings.mockRejectedValue(new Error('x'))
    const wrapper = await mountPage({ ...base, status: 'free', product: null, invoices: [] })
    expect(wrapper.find('[data-testid="plan-compare"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="plan-hero"]').exists()).toBe(true)
  })

  it('alert hampir penuh menyebut item; fitur terkunci memakai gembok', async () => {
    summary.mockResolvedValue([
      quota({ used: 85 }),
      quota({ feature_key: 'whatsapp.enabled', name: 'WhatsApp', state: 'hidden' }),
    ])
    const wrapper = await mountPage(base)
    expect(wrapper.get('[data-testid="near-limit-alert"]').text()).toContain(
      '1 kuota hampir penuh: Contact',
    )
    expect(wrapper.get('[data-testid="locked-feature"]').text()).toContain('WhatsApp')
    expect(wrapper.get('[data-testid="locked-feature"]').text()).toContain('Upgrade untuk membuka')
  })

  it('tanpa kuota hampir penuh → tidak ada alert', async () => {
    const wrapper = await mountPage(base)
    expect(wrapper.find('[data-testid="near-limit-alert"]').exists()).toBe(false)
  })

  it('hitung mundur reset hanya bila ada kuota bulanan', async () => {
    summary.mockResolvedValue([quota({ reset_strategy: 'monthly' })])
    const wrapper = await mountPage(base)
    expect(wrapper.get('[data-testid="plan-reset"]').text()).toContain('hari lagi')
    wrapper.unmount()
    summary.mockResolvedValue([quota()])
    const none = await mountPage(base)
    expect(none.find('[data-testid="plan-reset"]').exists()).toBe(false)
  })

  it('hash #pemakaian → scroll ke section setelah data dimuat', async () => {
    route.hash = '#pemakaian'
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    await mountPage(base)
    expect(scrollIntoView).toHaveBeenCalled()
  })

  it('403 pada langganan (tanpa izin billing) → pemakaian tetap tampil, tanpa galat penuh', async () => {
    route.hash = ''
    subscription.mockReset()
    subscription.mockRejectedValue({ response: { status: 403 } })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = mount(SubscriptionPage, {
      global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] },
    })
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Paket dikelola oleh owner/admin organisasi.')
    expect(wrapper.find('[data-testid="plan-hero"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="plan-compare"]').exists()).toBe(false)
    expect(wrapper.find('#pemakaian [role="progressbar"]').exists()).toBe(true)
  })

  it('galat lain pada langganan → galat + muat ulang, pemakaian tetap tampil', async () => {
    subscription.mockReset()
    subscription.mockRejectedValue(new Error('boom'))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = mount(SubscriptionPage, {
      global: { plugins: [pinia, [VueQueryPlugin, { queryClient: client }]] },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('tidak dapat dimuat')
    expect(wrapper.find('#pemakaian [role="progressbar"]').exists()).toBe(true)
  })

  it('gagal memuat → pesan galat dengan tombol muat ulang', async () => {
    subscription.mockRejectedValueOnce(new Error('boom'))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = mount(SubscriptionPage, {
      global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
    })
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('tidak dapat dimuat')
    subscription.mockResolvedValue(base)
    await wrapper.get('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="subscription-banner"]').exists()).toBe(true)
  })
})
