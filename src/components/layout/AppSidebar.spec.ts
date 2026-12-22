import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const summary = vi.hoisted(() => vi.fn())
const pendingPayouts = vi.hoisted(() => vi.fn())
const receivableOverview = vi.hoisted(() => vi.fn())
const mikrotikRouters = vi.hoisted(() => vi.fn())
const mikrotikTaskSummary = vi.hoisted(() => vi.fn())
const landingSubmissions = vi.hoisted(() => vi.fn())

vi.mock('@/features/settlement/api/settlement.api', () => ({
  settlementApi: { listPendingPayoutAccounts: pendingPayouts },
}))
vi.mock('@/features/receivable/api/receivable.api', () => ({
  receivableApi: { overview: { get: receivableOverview } },
}))
vi.mock('@/features/mikrotik/api/mikrotik.api', () => ({
  mikrotikApi: {
    routers: { list: mikrotikRouters },
    tasks: { summary: mikrotikTaskSummary },
  },
}))
vi.mock('@/features/landing/shared/api/landing.api', () => ({
  landingApi: { listSubmissions: landingSubmissions },
}))
vi.mock('@/features/entitlements/api/entitlements.api', () => ({ entitlementsApi: { summary } }))
vi.mock('@/features/customer/api/self-serve.api', () => ({
  selfServeApi: { subscription: vi.fn().mockResolvedValue({ product: null }), bills: vi.fn() },
}))

const routeState = vi.hoisted(() => ({
  path: '/app/crm/leads',
  name: 'crm-leads',
  meta: {} as Record<string, unknown>,
}))
const dummyFlag = vi.hoisted(() => ({ value: false }))
vi.mock('@/features/platform-console/dummy/flag', () => ({
  isConsoleDummyEnabled: () => dummyFlag.value,
}))
vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  RouterLink: { props: ['to'], template: '<a><slot /></a>' },
}))

const allowAllPerms = vi.hoisted(() => ({ value: true }))
const canBilling = vi.hoisted(() => ({ value: true }))
vi.mock('@/lib/permission', () => ({
  hasPermission: (perms: string[], perm: string | string[]) => {
    if (perm === 'organization.billing.read') return canBilling.value
    if (allowAllPerms.value) return true
    const list = Array.isArray(perm) ? perm : [perm]
    return list.some((p) => perms.includes(p))
  },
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

const groupButton = (w: ReturnType<typeof mountSidebar>, title: string) =>
  w.findAll('button[aria-expanded]').find((b) => b.text().includes(title))!

describe('AppSidebar entitlement filtering', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    allowAllPerms.value = true
    canBilling.value = true
    routeState.path = '/app/crm/leads'
    routeState.name = 'crm-leads'
    routeState.meta = {}
    receivableOverview.mockResolvedValue({
      active_contracts: 0,
      recurring_by_frequency: [],
      upcoming: [],
      unpaid: { count: 0, total_balance: '0', overdue_count: 0 },
      failed_sends: [],
    })
    mikrotikRouters.mockResolvedValue({ data: [], meta: { total: 0 } })
    mikrotikTaskSummary.mockResolvedValue({ counts: {}, oldest_pending_restore_at: null })
    landingSubmissions.mockResolvedValue({ data: [] })
  })

  it('hides menu items whose feature is hidden once the summary is loaded', async () => {
    summary.mockResolvedValue([
      item('crm.enabled', 'hidden'),
      item('receivable.enabled', 'unlimited'),
    ])
    const w = mountSidebar()
    await flushPromises()
    expect(w.text()).not.toContain('Leads')
    expect(w.text()).toContain('Invoice')
    expect(w.text()).toContain('Produk & Paket')
  })

  it('does not hide while summary loading', async () => {
    summary.mockReturnValue(new Promise(() => {}))
    const w = mountSidebar()
    await flushPromises()
    expect(w.text()).toContain('Leads')
    expect(w.text()).toContain('Invoice')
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

describe('AppSidebar tenant collapsible groups, auto-expand, and live badges', () => {
  const TENANT_KEY = 'tenant-sidebar-groups'
  const allTenantFeatures = [
    item('crm.enabled', 'unlimited'),
    item('receivable.enabled', 'unlimited'),
    item('mikrotik.enabled', 'unlimited'),
    item('whatsapp.enabled', 'unlimited'),
    item('landing.enabled', 'unlimited'),
    item('domain.enabled', 'unlimited'),
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    allowAllPerms.value = false
    canBilling.value = true
    summary.mockResolvedValue(allTenantFeatures)
    routeState.path = '/app/dashboard'
    routeState.name = 'dashboard'
    routeState.meta = {}
    receivableOverview.mockResolvedValue({
      active_contracts: 1,
      recurring_by_frequency: [],
      upcoming: [],
      unpaid: { count: 3, total_balance: '300000', overdue_count: 2 },
      failed_sends: [],
    })
    mikrotikRouters.mockResolvedValue({
      data: [
        { id: 'r1', last_check_status: 'ok' },
        { id: 'r2', last_check_status: 'error' },
      ],
      meta: { total: 2 },
    })
    mikrotikTaskSummary.mockResolvedValue({
      counts: { failed: 2 },
      oldest_pending_restore_at: '2026-12-22T09:00:00Z',
    })
    landingSubmissions.mockResolvedValue({
      data: Array.from({ length: 50 }, (_, i) => ({ id: i })),
    })
  })

  it('melipat grup tenant dan menyimpannya terpisah di tenant-sidebar-groups', async () => {
    const w = mountSidebar(['lead.read'])
    await flushPromises()
    expect(w.text()).toContain('Leads')
    const btn = groupButton(w, 'Penjualan')
    await btn.trigger('click')
    expect(w.text()).not.toContain('Leads')
    expect(JSON.parse(localStorage.getItem(TENANT_KEY)!)).toContain('Penjualan')
    expect(localStorage.getItem('platform-sidebar-groups')).toBeNull()
  })

  it('membuka otomatis submenu bersarang yang memuat route aktif (PB-16)', async () => {
    routeState.path = '/app/whatsapp'
    routeState.name = 'whatsapp'
    const w = mountSidebar(['whatsapp.session.read'])
    await flushPromises()
    expect(w.text()).toContain('Kanal Komunikasi')
    expect(w.text()).toContain('WhatsApp')
  })

  it('menampilkan badge antrean nyata untuk Invoice, Router, Isolir, dan Kiriman Formulir (50+)', async () => {
    const w = mountSidebar([
      'invoice.read',
      'contract.read',
      'mikrotik_router.read',
      'mikrotik_task.read',
      'landing.submission.read',
    ])
    await flushPromises()
    await flushPromises()
    expect(w.get('[aria-label="2 invoice melewati jatuh tempo"]').text()).toBe('2')
    expect(w.get('[aria-label="1 router bermasalah"]').text()).toBe('1')
    expect(w.get('[aria-label="3 tugas isolir perlu perhatian"]').text()).toBe('3')
    const subBadge = w
      .findAll('span[aria-label]')
      .find((el) => el.attributes('aria-label') === '50+ kiriman formulir baru')
    expect(subBadge?.text()).toBe('50+')
  })

  it('tidak memanggil query badge bila permission atau entitlement tidak ada', async () => {
    summary.mockResolvedValue([item('mikrotik.enabled', 'hidden')])
    mountSidebar(['mikrotik_router.read'])
    await flushPromises()
    expect(receivableOverview).not.toHaveBeenCalled()
    expect(mikrotikTaskSummary).not.toHaveBeenCalled()
    expect(landingSubmissions).not.toHaveBeenCalled()
  })
})

describe('AppSidebar platform collapsible groups', () => {
  const KEY = 'platform-sidebar-groups'
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    allowAllPerms.value = false
    canBilling.value = true
    dummyFlag.value = false
    summary.mockResolvedValue([])
    routeState.path = '/platform/dashboard'
    routeState.name = 'platform-dashboard'
    routeState.meta = {}
  })

  it('collapses a group on click and persists it', async () => {
    const w = mountSidebar(['lead.read'])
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
    const w = mountSidebar(['lead.read'])
    await flushPromises()
    expect(w.text()).not.toContain('Leads')
  })

  it('opens a collapsed group that contains the active route', async () => {
    localStorage.setItem(KEY, JSON.stringify(['Penjualan']))
    routeState.path = '/platform/crm/leads'
    routeState.name = 'platform-crm-leads'
    const w = mountSidebar(['lead.read'])
    await flushPromises()
    expect(w.text()).toContain('Leads')
  })

  it('membuka otomatis Kanal Notifikasi saat route aktif berada di dalamnya (PB-16)', async () => {
    routeState.path = '/platform/mail/senders'
    routeState.name = 'platform-mail-senders'
    const w = mountSidebar(['platform.mail.sender.read'])
    await flushPromises()
    expect(w.text()).toContain('Email & Pengirim')
  })

  it('opens all groups when storage is corrupt', async () => {
    localStorage.setItem(KEY, '{rusak')
    const w = mountSidebar(['lead.read'])
    await flushPromises()
    expect(w.text()).toContain('Leads')
    expect(groupButton(w, 'Penjualan').attributes('aria-expanded')).toBe('true')
  })

  it('does not make the untitled group collapsible', async () => {
    const w = mountSidebar(['platform.console.access', 'lead.read'])
    await flushPromises()
    const titles = w.findAll('button[aria-expanded]').map((b) => b.text())
    expect(titles.some((t) => t === '')).toBe(false)
  })

  it('hides sample badges when the dummy flag is off', async () => {
    const w = mountSidebar(['notification_log.read'])
    await flushPromises()
    expect(w.find('[aria-label$="(data contoh)"]').exists()).toBe(false)
  })

  it('shows sample badges with aria-label when the dummy flag is on', async () => {
    dummyFlag.value = true
    const w = mountSidebar(['notification_log.read'])
    await flushPromises()
    const badges = w.findAll('[aria-label$="perlu tindakan (data contoh)"]')
    expect(badges.length).toBe(1)
  })

  it('sample badge: penanda "contoh" terlihat, title merujuk P-xx, gaya netral bukan merah', async () => {
    dummyFlag.value = true
    const w = mountSidebar(['notification_log.read'])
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
