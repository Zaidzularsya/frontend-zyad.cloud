import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'

const h = vi.hoisted(() => ({
  flag: { on: false },
  q: {} as Record<string, { data?: unknown; error?: boolean; loading?: boolean }>,
  refetch: {} as Record<string, ReturnType<typeof vi.fn>>,
}))

function fake(name: string) {
  const spec = h.q[name] ?? {}
  const refetch = (h.refetch[name] ??= vi.fn())
  return {
    data: ref(spec.data),
    isLoading: ref(Boolean(spec.loading)),
    isError: ref(Boolean(spec.error)),
    refetch,
  }
}

vi.mock('@/features/platform-console/dummy/flag', () => ({
  isConsoleDummyEnabled: () => h.flag.on,
}))
vi.mock('@/features/platform-console/api/dashboard.queries', () => ({
  useDashboardOverviewQuery: () => fake('overview'),
  usePendingPayoutCountQuery: () => fake('payout'),
  useTenantStatusCountQuery: (s: string) => fake(`tenant-${s}`),
  useRecentTenantsQuery: () => fake('recent'),
  useNewLeadsQuery: () => fake('leads'),
  useOpenDealsCountQuery: () => fake('deals'),
  useSentQuotationsCountQuery: () => fake('quotations'),
  useNewSubmissionsCountQuery: () => fake('submissions'),
}))
vi.mock('@/features/social-moderation/api/moderation.queries', () => ({
  useModerationSummaryQuery: () => fake('moderation'),
}))

import { useAuthStore } from '@/stores/auth.store'
import PlatformDashboardPage from './PlatformDashboardPage.vue'

const ALL = [
  'platform.console.access',
  'platform.organization.read',
  'platform.social.moderate',
  'contract.read',
  'invoice.read',
  'settlement.manage',
  'notification_log.read',
  'lead.read',
  'deal.read',
  'quotation.read',
  'landing.submission.read',
]

const overview = {
  active_contracts: 2,
  recurring_by_frequency: [{ frequency: 'monthly', label: 'Bulanan', amount: '1500000' }],
  upcoming: [{ bill_on: '2026-12-20', amount: '1000000' }],
  unpaid: { count: 3, total_balance: '2500000', overdue_count: 1 },
  failed_sends: [],
}

function seedClean() {
  h.q = {
    overview: { data: overview },
    payout: { data: 0 },
    moderation: { data: { open_reports: 0, hidden_pending_review: 0 } },
    'tenant-active': { data: 7 },
    'tenant-suspended': { data: 2 },
    recent: { data: [] },
    leads: { data: { current: 4, previous: 3 } },
    deals: { data: 5 },
    quotations: { data: 6 },
    submissions: { data: 3 },
  }
}

async function render(
  permissions: string[],
  roles: string[] = ['super_admin'],
  name = 'Yulianto Yulianto',
) {
  setActivePinia(createPinia())
  useAuthStore().user = { id: 'u', name, email: 'a@x.id', roles, permissions } as never
  const w = mount(PlatformDashboardPage, {
    global: {
      stubs: {
        RouterLink: RouterLinkStub,
        DashboardRevenueTrend: { template: '<i data-trend />' },
      },
    },
  })
  await flushPromises()
  return w
}

describe('PlatformDashboardPage', () => {
  beforeEach(() => {
    h.flag.on = false
    h.refetch = {}
    seedClean()
    vi.setSystemTime(new Date('2026-12-17T01:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('kepala: salam, tanggal WIB, dan peran', async () => {
    const w = await render(ALL)
    expect(w.find('h1').text()).toBe('Selamat pagi, Yulianto')
    expect(w.text()).toContain('Kamis, 17 Des 2026 · Peran: Super Admin')
  })

  it('kepala: bagian peran dihilangkan bila tanpa label', async () => {
    const w = await render(['platform.organization.read'], [])
    expect(w.text()).toContain('Kamis, 17 Des 2026')
    expect(w.text()).not.toContain('Peran:')
  })

  it('query tanpa data (paused/offline) dianggap memuat: tidak bersih, tidak ada angka 0', async () => {
    h.q = {
      overview: {},
      payout: {},
      moderation: {},
      'tenant-active': {},
      'tenant-suspended': {},
      recent: {},
      leads: {},
      deals: {},
      quotations: {},
      submissions: {},
    }
    const w = await render(ALL)
    expect(w.text()).not.toContain('Semua antrean bersih')
    expect(w.text()).not.toContain('7 hari sebelumnya')
    expect(w.find('[aria-busy="true"]').exists()).toBe(true)
  })

  it('super admin dengan semua sumber 0 menampilkan Semua antrean bersih', async () => {
    const w = await render(ALL)
    expect(w.text()).toContain('Semua antrean bersih')
    expect(w.text()).toContain('Operasional')
    expect(w.text()).toContain('Penjualan')
    expect(w.text()).toContain('Keuangan')
    expect(w.text()).toContain('Situs Zyad')
    expect(w.text()).not.toContain('Total pengguna')
  })

  it('error overview: baris error dan kartu Keuangan error, Operasional tetap tampil', async () => {
    h.q.overview = { error: true }
    const w = await render(ALL)
    expect(w.text()).toContain('Gagal memuat Invoice gagal terkirim.')
    expect(w.text()).toContain('Gagal memuat Tagihan belum lunas.')
    expect(w.text()).not.toContain('Semua antrean bersih')
    expect(w.text()).toContain('Tenant aktif')
    expect(w.text()).toContain('7')
  })

  it('Coba lagi memanggil refetch sumber yang bersangkutan', async () => {
    h.q.overview = { error: true }
    const w = await render(ALL)
    const retry = w.findAll('button').filter((b) => b.text() === 'Coba lagi')
    expect(retry.length).toBeGreaterThan(0)
    await retry[0]!.trigger('click')
    expect(h.refetch.overview).toHaveBeenCalled()
  })

  it('sumber masih memuat tidak menampilkan Semua antrean bersih', async () => {
    h.q.payout = { loading: true }
    const w = await render(ALL)
    expect(w.text()).not.toContain('Semua antrean bersih')
  })

  it('Support: Perlu tindakan dan Operasional, tanpa Keuangan/Penjualan', async () => {
    const w = await render(
      [
        'platform.console.access',
        'platform.organization.read',
        'platform.social.moderate',
        'notification_log.read',
      ],
      ['platform_support'],
    )
    expect(w.text()).toContain('Perlu tindakan')
    expect(w.text()).toContain('Operasional')
    expect(w.text()).not.toContain('Keuangan')
    expect(w.text()).not.toContain('Penjualan')
  })

  it('Marketing: tanpa Perlu tindakan, Situs Zyad tampil', async () => {
    const w = await render(
      ['platform.console.access', 'landing.submission.read'],
      ['platform_marketing'],
    )
    expect(w.text()).not.toContain('Perlu tindakan')
    expect(w.text()).toContain('Situs Zyad')
    expect(w.text()).toContain('Kiriman formulir baru')
    expect(w.text()).not.toContain('menu di samping')
  })

  it('peran tanpa izin sumber melihat arahan ke menu', async () => {
    const w = await render(['platform.console.access', 'user.read'], ['platform_support'])
    expect(w.text()).toContain('menu di samping')
    expect(w.text()).not.toContain('Perlu tindakan')
  })

  it('flag off: tanpa baris P-12 dan tanpa tren P-06', async () => {
    const w = await render(ALL)
    expect(w.text()).not.toContain('Data contoh')
    expect(w.text()).not.toContain('Tren pendapatan bulanan')
    expect(w.find('[data-trend]').exists()).toBe(false)
  })

  it('flag on: baris P-12 dan tren P-06 dengan chip Data contoh', async () => {
    h.flag.on = true
    const w = await render(ALL)
    expect(w.text()).toContain('5 email atau WhatsApp sistem gagal')
    expect(w.text()).toContain('Tren pendapatan bulanan')
    expect(w.findAll('[title*="P-12"]').length).toBe(1)
    expect(w.findAll('[title*="P-06"]').length).toBe(1)
    expect(w.find('[data-trend]').exists()).toBe(true)
    expect(w.text()).not.toContain('Semua antrean bersih')
  })

  it('link Tenant ditangguhkan mengarah ke /platform/tenants?status=suspended', async () => {
    const w = await render(ALL)
    const link = w
      .findAllComponents(RouterLinkStub)
      .find((l) => l.attributes('aria-label')?.startsWith('Tenant ditangguhkan'))
    expect(link?.props('to')).toEqual({ name: 'platform-tenants', query: { status: 'suspended' } })
  })

  it('tenant baru 7 hari dibatasi 100+', async () => {
    h.q.recent = { data: Array.from({ length: 100 }, () => '2026-12-16T01:00:00Z') }
    const w = await render(ALL)
    expect(w.text()).toContain('100+')
  })

  it('pendapatan berulang kosong menampilkan teks kosong', async () => {
    h.q.overview = { data: { ...overview, recurring_by_frequency: [] } }
    const w = await render(ALL)
    expect(w.text()).toContain('Belum ada kontrak berulang aktif.')
  })
})
