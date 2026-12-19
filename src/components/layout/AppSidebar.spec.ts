import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const summary = vi.hoisted(() => vi.fn())
const pendingPayouts = vi.hoisted(() => vi.fn())
vi.mock('@/features/settlement/api/settlement.api', () => ({
  settlementApi: { listPendingPayoutAccounts: pendingPayouts },
}))

vi.mock('@/features/entitlements/api/entitlements.api', () => ({ entitlementsApi: { summary } }))
vi.mock('@/features/customer/api/self-serve.api', () => ({
  selfServeApi: { subscription: vi.fn().mockResolvedValue({ product: null }), bills: vi.fn() },
}))
const routeState = vi.hoisted(() => ({ path: '/app/crm/leads', name: 'crm-leads' }))
const dummyFlag = vi.hoisted(() => ({ value: false }))
vi.mock('@/features/platform-console/dummy/flag', () => ({
  isConsoleDummyEnabled: () => dummyFlag.value,
}))
vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  RouterLink: { props: ['to'], template: '<a><slot /></a>' },
}))
const canBilling = vi.hoisted(() => ({ value: true }))
vi.mock('@/lib/permission', () => ({
  hasPermission: (_p: string[], perm: string) =>
    perm === 'organization.billing.read' ? canBilling.value : true,
}))

import { useAuthStore } from '@/stores/auth.store'
import AppSidebar from './AppSidebar.vue'

const item = (feature_key: string, state: 'unlimited' | 'hidden') => ({
  feature_key,
  module: feature_key.split('.')[0],
  name: feature_key,
  state,
  reset_strategy: 'never',
  at_limit: false,
})

function mountSidebar(permissions: string[] = []) {
  setActivePinia(createPinia())
  useAuthStore().user = { id: 'u1', roles: [], permissions } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return mount(AppSidebar, {
    global: {
      plugins: [[VueQueryPlugin, { queryClient: client }]],
      stubs: { RouterLink: { template: '<a><slot /></a>' } },
    },
  })
}

describe('AppSidebar entitlement filtering', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    canBilling.value = true
  })

  it('hides menu items whose feature is hidden once the summary is loaded', async () => {
    summary.mockResolvedValue([
      item('crm.enabled', 'hidden'),
      item('receivable.enabled', 'unlimited'),
    ])
    const w = mountSidebar()
    await flushPromises()
    expect(w.text()).not.toContain('Leads')
    expect(w.text()).toContain('Invoices')
    // Produk is never tagged with a feature.
    expect(w.text()).toContain('Produk')
  })

  it('does not hide while summary loading', async () => {
    summary.mockReturnValue(new Promise(() => {}))
    const w = mountSidebar()
    await flushPromises()
    expect(w.text()).toContain('Leads')
    expect(w.text()).toContain('Invoices')
  })

  it('does not hide when the summary request fails', async () => {
    summary.mockRejectedValue(new Error('boom'))
    const w = mountSidebar()
    await flushPromises()
    expect(w.text()).toContain('Leads')
  })

  it('renders the footer strip only with organization.billing.read', async () => {
    summary.mockResolvedValue([])
    const withPerm = mountSidebar()
    await flushPromises()
    expect(withPerm.find('aside > div.border-t').exists()).toBe(true)
    canBilling.value = false
    const sales = mountSidebar()
    await flushPromises()
    expect(sales.find('aside > div.border-t').exists()).toBe(false)
  })
})

describe('AppSidebar platform collapsible groups', () => {
  const KEY = 'platform-sidebar-groups'
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    canBilling.value = true
    dummyFlag.value = false
    summary.mockResolvedValue([])
    routeState.path = '/platform/dashboard'
    routeState.name = 'platform-dashboard'
  })

  const groupButton = (w: ReturnType<typeof mountSidebar>, title: string) =>
    w.findAll('button[aria-expanded]').find((b) => b.text().includes(title))!

  it('collapses a group on click and persists it', async () => {
    const w = mountSidebar()
    await flushPromises()
    expect(w.text()).toContain('Leads')
    const btn = groupButton(w, 'Penjualan')
    expect(btn.attributes('aria-expanded')).toBe('true')
    await btn.trigger('click')
    expect(w.text()).not.toContain('Leads')
    expect(groupButton(w, 'Penjualan').attributes('aria-expanded')).toBe('false')
    expect(JSON.parse(localStorage.getItem(KEY)!)).toContain('Penjualan')
  })

  it('keeps the collapsed state after remount', async () => {
    localStorage.setItem(KEY, JSON.stringify(['Penjualan']))
    const w = mountSidebar()
    await flushPromises()
    expect(w.text()).not.toContain('Leads')
  })

  it('opens a collapsed group that contains the active route', async () => {
    localStorage.setItem(KEY, JSON.stringify(['Penjualan']))
    routeState.path = '/platform/crm/leads'
    routeState.name = 'platform-crm-leads'
    const w = mountSidebar()
    await flushPromises()
    expect(w.text()).toContain('Leads')
  })

  it('opens all groups when storage is corrupt', async () => {
    localStorage.setItem(KEY, '{rusak')
    const w = mountSidebar()
    await flushPromises()
    expect(w.text()).toContain('Leads')
    expect(groupButton(w, 'Penjualan').attributes('aria-expanded')).toBe('true')
  })

  it('does not make the untitled group collapsible', async () => {
    const w = mountSidebar()
    await flushPromises()
    const titles = w.findAll('button[aria-expanded]').map((b) => b.text())
    expect(titles.some((t) => t === '')).toBe(false)
  })

  it('hides sample badges when the dummy flag is off', async () => {
    const w = mountSidebar()
    await flushPromises()
    expect(w.find('[aria-label$="(data contoh)"]').exists()).toBe(false)
  })

  it('shows sample badges with aria-label when the dummy flag is on', async () => {
    dummyFlag.value = true
    const w = mountSidebar()
    await flushPromises()
    const badges = w.findAll('[aria-label$="perlu tindakan (data contoh)"]')
    expect(badges.length).toBe(1)
  })

  it('sample badge: penanda "contoh" terlihat, title merujuk P-xx, gaya netral bukan merah', async () => {
    dummyFlag.value = true
    const w = mountSidebar()
    await flushPromises()
    const badges = w.findAll('[aria-label$="perlu tindakan (data contoh)"]')
    const titles = badges.map((b) => b.attributes('title')).sort()
    expect(titles).toEqual(['Belum terhubung ke API (P-12)'])
    for (const b of badges) {
      expect(b.text()).toContain('contoh')
      expect(b.classes()).not.toContain('bg-red-600')
    }
  })

  it('badge payout nyata: menampilkan meta.total tanpa chip contoh', async () => {
    pendingPayouts.mockResolvedValue({ data: [], meta: { total: 2 } })
    const w = mountSidebar(['settlement.manage'])
    await flushPromises()
    const badge = w.get('[aria-label="2 rekening menunggu verifikasi"]')
    expect(badge.text()).toBe('2')
    expect(w.find('[title="Belum terhubung ke API (P-03)"]').exists()).toBe(false)
  })

  it('badge payout: nilai 0 tidak ditampilkan', async () => {
    pendingPayouts.mockResolvedValue({ data: [], meta: { total: 0 } })
    const w = mountSidebar(['settlement.manage'])
    await flushPromises()
    expect(w.find('[aria-label$="rekening menunggu verifikasi"]').exists()).toBe(false)
  })

  it('badge payout: flag dummy on tidak menampilkan angka contoh payout', async () => {
    dummyFlag.value = true
    pendingPayouts.mockResolvedValue({ data: [], meta: { total: 0 } })
    const w = mountSidebar(['settlement.manage'])
    await flushPromises()
    expect(w.find('[title="Belum terhubung ke API (P-03)"]').exists()).toBe(false)
  })

  it('badge payout: tanpa settlement.manage tidak query', async () => {
    pendingPayouts.mockClear()
    const w = mountSidebar([])
    await flushPromises()
    expect(pendingPayouts).not.toHaveBeenCalled()
    expect(w.find('[aria-label$="rekening menunggu verifikasi"]').exists()).toBe(false)
  })

  it('badge payout: tidak query di mode tenant', async () => {
    pendingPayouts.mockClear()
    routeState.path = '/app/dashboard'
    routeState.name = 'dashboard'
    mountSidebar(['settlement.manage'])
    await flushPromises()
    expect(pendingPayouts).not.toHaveBeenCalled()
  })
})
