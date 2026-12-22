import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SubscriptionView } from '@/features/customer/api/self-serve.api'

const entitlementSummary = vi.hoisted(() => vi.fn())
const subscription = vi.hoisted(() => vi.fn())
const bills = vi.hoisted(() => vi.fn())
const receivableOverview = vi.hoisted(() => vi.fn())
const mikrotikRouters = vi.hoisted(() => vi.fn())
const mikrotikSecretsSummary = vi.hoisted(() => vi.fn())
const mikrotikTasksSummary = vi.hoisted(() => vi.fn())
const mikrotikOnboarding = vi.hoisted(() => vi.fn())
const mikrotikControl = vi.hoisted(() => vi.fn())
const mikrotikPreviewSummary = vi.hoisted(() => vi.fn())
const leadsDashboard = vi.hoisted(() => vi.fn())
const dealsList = vi.hoisted(() => vi.fn())
const quotationsList = vi.hoisted(() => vi.fn())
const landingSubmissions = vi.hoisted(() => vi.fn())
const ownBalance = vi.hoisted(() => vi.fn())
const storageSummary = vi.hoisted(() => vi.fn())

vi.mock('@/features/entitlements/api/entitlements.api', () => ({
  entitlementsApi: { summary: entitlementSummary },
}))
vi.mock('@/features/customer/api/self-serve.api', () => ({
  selfServeApi: { subscription: () => subscription(), bills: () => bills() },
}))
vi.mock('@/features/receivable/api/receivable.api', () => ({
  receivableApi: { overview: { get: receivableOverview } },
}))
vi.mock('@/features/mikrotik/api/mikrotik.api', () => ({
  mikrotikApi: {
    routers: { list: mikrotikRouters },
    secrets: { summary: mikrotikSecretsSummary },
    tasks: { summary: mikrotikTasksSummary },
    onboarding: { get: mikrotikOnboarding },
    control: { get: mikrotikControl, previewSummary: mikrotikPreviewSummary },
  },
}))
vi.mock('@/features/crm/leads/api/leads.api', () => ({
  leadsApi: { dashboard: leadsDashboard },
}))
vi.mock('@/features/crm/deals/api/deals.api', () => ({
  dealsApi: { list: dealsList },
}))
vi.mock('@/features/crm/quotations/api/quotations.api', () => ({
  quotationsApi: { list: quotationsList },
}))
vi.mock('@/features/landing/shared/api/landing.api', () => ({
  landingApi: { listSubmissions: landingSubmissions },
}))
vi.mock('@/features/settlement/api/settlement.api', () => ({
  settlementApi: { own: { balance: ownBalance } },
}))
vi.mock('@/features/storage/api/storage.api', () => ({
  storageApi: { summary: storageSummary },
}))

import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import DashboardPage from './DashboardPage.vue'

const ent = (feature_key: string, state: 'unlimited' | 'hidden' = 'unlimited') => ({
  feature_key,
  module: feature_key.split('.')[0],
  name: feature_key,
  state,
  reset_strategy: 'never',
  at_limit: false,
})

const baseSub: SubscriptionView = {
  status: 'active',
  product: { name: 'ISP Pro', sku: 'ISP-PRO', frequency: 'monthly' },
  contract_number: 'CTR-1',
  next_invoice_date: '2026-12-29',
  overdue_days: 0,
  suspend_in_days: null,
  features: [],
  invoices: [
    {
      number: 'INV-1',
      status: 'paid',
      total: '333000.00',
      period_label: '',
      due_date: '2026-10-12',
      url: 'u1',
    },
    {
      number: 'INV-2',
      status: 'issued',
      total: '333000.00',
      period_label: '',
      due_date: '2026-11-12',
      url: 'u2',
    },
    {
      number: 'INV-3',
      status: 'overdue',
      total: '333000.00',
      period_label: '',
      due_date: '2026-09-12',
      url: 'u3',
    },
  ],
}

interface MountOpts {
  view?: SubscriptionView
  permissions?: string[]
  features?: string[]
}

async function mountPage(opts: MountOpts = {}) {
  const { view = baseSub, permissions = ['organization.billing.read'], features = [] } = opts
  subscription.mockResolvedValue(view)
  entitlementSummary.mockResolvedValue(features.map((f) => ent(f)))

  setActivePinia(createPinia())
  useAuthStore().user = {
    id: 'u1',
    name: 'Yulianto Pratama',
    email: 'y@x.id',
    roles: [],
    permissions,
  } as never
  useTenantStore().hydrate(
    [{ id: 'org-1', name: 'Nusantara Net', slug: 'nusantara-net', type: 'customer' }] as never,
    'org-1',
  )

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = mount(DashboardPage, {
    global: {
      plugins: [[VueQueryPlugin, { queryClient: client }]],
      stubs: {
        RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' },
        ServiceAreaPrompt: true,
      },
    },
  })
  await flushPromises()
  await flushPromises()
  return wrapper
}

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    bills.mockResolvedValue({ seller: null, invoices: [] })
    receivableOverview.mockResolvedValue({
      active_contracts: 138,
      recurring_by_frequency: [{ frequency: 'monthly', label: 'Bulanan', amount: '45000000' }],
      upcoming: [{ bill_on: '2026-12-25', amount: '250000' }],
      unpaid: { count: 12, total_balance: '3600000', overdue_count: 6 },
      failed_sends: [{ id: 'f1' }, { id: 'f2' }],
    })
    mikrotikRouters.mockResolvedValue({
      data: [
        { id: 'r1', last_check_status: 'ok' },
        { id: 'r2', last_check_status: 'ok' },
        { id: 'r3', last_check_status: 'error' },
      ],
      meta: { total: 3 },
    })
    mikrotikSecretsSummary.mockResolvedValue({ active: 142, inactive: 8 })
    mikrotikTasksSummary.mockResolvedValue({
      counts: { failed: 2 },
      oldest_pending_restore_at: new Date(Date.now() - 12 * 60_000).toISOString(),
    })
    mikrotikOnboarding.mockResolvedValue({ complete: true })
    mikrotikControl.mockResolvedValue({
      mode: 'active',
      grace_days: 3,
      isolated_secrets: 5,
    })
    mikrotikPreviewSummary.mockResolvedValue({ target: 4 })
    leadsDashboard.mockResolvedValue({ created: { current: 11, previous: 7 } })
    dealsList.mockResolvedValue({ data: [], meta: { total: 8 } })
    quotationsList.mockResolvedValue({ data: [], meta: { total: 3 } })
    landingSubmissions.mockResolvedValue({ data: [{ id: 's1' }, { id: 's2' }, { id: 's3' }] })
    ownBalance.mockResolvedValue({
      balance: '4250000',
      paid_in: '5000000',
      settled: '750000',
      adjusted: '0',
    })
    storageSummary.mockResolvedValue({
      used_bytes: 1024 * 1024 * 1024,
      limit_bytes: 5 * 1024 * 1024 * 1024,
      categories: [],
      landing_media: { count: 0, size_bytes: 0 },
    })
  })

  it('menampilkan salam, nama workspace, nama produk, status, dan hitungan tagihan', async () => {
    const wrapper = await mountPage()
    expect(wrapper.text()).toContain('Yulianto')
    expect(wrapper.text()).toContain('Nusantara Net')
    expect(wrapper.text()).toContain('ISP Pro')
    expect(wrapper.text()).toContain('Aktif')
    expect(wrapper.get('[data-test="total-invoices"]').text()).toBe('3')
    expect(wrapper.get('[data-test="open-invoices"]').text()).toBe('2')
    expect(wrapper.text()).toContain('INV-2')
  })

  it('tenant Free tanpa modul bisnis menampilkan Paket Free dan Langkah awal tanpa query modul lain', async () => {
    const wrapper = await mountPage({
      view: { ...baseSub, status: 'free', product: null, invoices: [] },
      features: ['landing.enabled'],
      permissions: ['organization.billing.read', 'user.read'],
    })
    expect(wrapper.text()).toContain('Paket Free')
    expect(wrapper.text()).toContain('Langkah awal workspace')
    expect(wrapper.text()).toContain('Buat halaman situs')
    expect(mikrotikRouters).not.toHaveBeenCalled()
    expect(receivableOverview).not.toHaveBeenCalled()
    expect(leadsDashboard).not.toHaveBeenCalled()
  })

  it('tenant ISP penuh menampilkan Perlu tindakan berurutan dan ringkasan seluruh modul aktif', async () => {
    const wrapper = await mountPage({
      features: ['mikrotik.enabled', 'receivable.enabled', 'crm.enabled', 'landing.enabled'],
      permissions: [
        'organization.billing.read',
        'mikrotik_router.read',
        'mikrotik_secret.read',
        'mikrotik_task.read',
        'mikrotik_control.read',
        'contract.read',
        'invoice.read',
        'lead.read',
        'deal.read',
        'quotation.read',
        'landing.submission.read',
        'settlement.read',
        'storage.object.read',
      ],
    })
    const text = wrapper.text()
    expect(text).toContain('Perlu tindakan')
    expect(text).toContain('Pemulihan isolir tertunda')
    expect(text).toContain('2 tugas isolir gagal dieksekusi')
    expect(text).toContain('1 router MikroTik tidak terhubung atau gagal dicek')
    expect(text).toContain('6 invoice pelanggan melewati jatuh tempo')
    expect(text).toContain('2 invoice pelanggan gagal terkirim')
    expect(text).toContain('3 kiriman formulir baru menunggu ditinjau')

    expect(text).toContain('Jaringan')
    expect(text).toContain('2 / 3')
    expect(text).toContain('142')
    expect(text).toContain('Penagihan')
    expect(text).toContain('138')
    expect(text).toContain('Penjualan')
    expect(text).toContain('11')
    expect(text).toContain('7 hari sebelumnya: 7')
    expect(text).not.toContain('[object Object]')
    expect(text).toContain('Situs & Workspace')
    expect(text).not.toContain('Langkah awal workspace')
  })

  it('staf teknisi jaringan hanya melihat seksi Jaringan tanpa Penagihan atau Penjualan', async () => {
    const wrapper = await mountPage({
      features: ['mikrotik.enabled', 'receivable.enabled', 'crm.enabled'],
      permissions: ['mikrotik_router.read', 'mikrotik_secret.read', 'mikrotik_task.read'],
    })
    expect(wrapper.text()).toContain('Jaringan')
    expect(wrapper.text()).not.toContain('Tagihan belum lunas')
    expect(wrapper.text()).not.toContain('Lead baru (7 hari)')
    expect(receivableOverview).not.toHaveBeenCalled()
    expect(leadsDashboard).not.toHaveBeenCalled()
  })

  it('tetap tampil saat memuat langganan gagal dan menampilkan tombol coba lagi', async () => {
    subscription.mockRejectedValue(new Error('boom'))
    entitlementSummary.mockResolvedValue([])
    setActivePinia(createPinia())
    useAuthStore().user = {
      id: 'u1',
      name: 'Budi',
      email: 'b@x.id',
      roles: [],
      permissions: [],
    } as never
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = mount(DashboardPage, {
      global: {
        plugins: [[VueQueryPlugin, { queryClient: client }]],
        stubs: { RouterLink: { template: '<a><slot /></a>' }, ServiceAreaPrompt: true },
      },
    })
    await flushPromises()
    expect(wrapper.text()).toContain('Gagal memuat langganan')
    expect(wrapper.text()).toContain('Coba lagi')
  })

  describe('tagihan dari penjual (pembeli/reseller tenant)', () => {
    const sellerBills = {
      seller: { name: 'Ethernet Net' },
      invoices: [
        {
          number: 'RCV-9',
          status: 'issued',
          total: '112000.00',
          period_label: '',
          due_date: '2026-11-12',
          url: 'https://x/i/9',
        },
        {
          number: 'RCV-8',
          status: 'paid',
          total: '112000.00',
          period_label: '',
          due_date: '2026-10-12',
          url: 'https://x/i/8',
        },
      ],
    }
    const freeView = { ...baseSub, status: 'free' as const, product: null, invoices: [] }

    it('memakai tagihan penjual saat langganan platform tidak punya invoice', async () => {
      bills.mockResolvedValue(sellerBills)
      const wrapper = await mountPage({ view: freeView })
      expect(wrapper.get('[data-test="total-invoices"]').text()).toBe('2')
      expect(wrapper.get('[data-test="open-invoices"]').text()).toBe('1')
      expect(wrapper.text()).toContain('RCV-9')
      expect(wrapper.text()).toContain('Ethernet Net')
      expect(wrapper.text()).not.toContain('Paket Free')
    })

    it('langganan platform yang punya invoice tetap diutamakan', async () => {
      bills.mockResolvedValue(sellerBills)
      const wrapper = await mountPage({ view: baseSub })
      expect(wrapper.text()).toContain('INV-2')
      expect(wrapper.text()).not.toContain('RCV-9')
    })

    it('gagal memuat tagihan penjual tidak merusak dashboard', async () => {
      bills.mockRejectedValue(new Error('boom'))
      const wrapper = await mountPage({ view: freeView })
      expect(wrapper.text()).toContain('Paket Free')
      expect(wrapper.text()).not.toContain('Gagal memuat langganan')
    })
  })
})
