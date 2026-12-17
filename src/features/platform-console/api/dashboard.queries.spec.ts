import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'

const h = vi.hoisted(() => ({
  perms: new Set<string>(),
  overview: vi.fn(),
  pending: vi.fn(),
  orgList: vi.fn(),
  submissions: vi.fn(),
  leads: vi.fn(),
  deals: vi.fn(),
  quotations: vi.fn(),
}))

vi.mock('@/stores/auth.store', () => ({
  useAuthStore: () => ({ can: (p: string) => h.perms.has(p) }),
}))
vi.mock('@/features/receivable/api/receivable.api', () => ({
  receivableApi: { overview: { get: h.overview } },
}))
vi.mock('@/features/settlement/api/settlement.api', () => ({
  settlementApi: { listPendingPayoutAccounts: h.pending },
}))
vi.mock('@/features/platform/api/organizations.api', () => ({
  platformOrganizationsApi: { list: h.orgList },
}))
vi.mock('@/features/landing/shared/api/landing.api', () => ({
  landingApi: { listSubmissions: h.submissions },
}))
vi.mock('@/features/crm/leads/api/leads.api', () => ({ leadsApi: { dashboard: h.leads } }))
vi.mock('@/features/crm/deals/api/deals.api', () => ({ dealsApi: { list: h.deals } }))
vi.mock('@/features/crm/quotations/api/quotations.api', () => ({
  quotationsApi: { list: h.quotations },
}))

import {
  useDashboardOverviewQuery,
  useNewLeadsQuery,
  useNewSubmissionsCountQuery,
  useOpenDealsCountQuery,
  usePendingPayoutCountQuery,
  useRecentTenantsQuery,
  useSentQuotationsCountQuery,
  useTenantStatusCountQuery,
} from './dashboard.queries'

function run<T>(hook: () => T): T {
  let result!: T
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  mount(
    defineComponent({
      setup() {
        result = hook()
        return () => null
      },
    }),
    { global: { plugins: [[VueQueryPlugin, { queryClient: client }]] } },
  )
  return result
}

describe('dashboard.queries', () => {
  beforeEach(() => {
    h.perms = new Set()
    for (const m of [
      h.overview,
      h.pending,
      h.orgList,
      h.submissions,
      h.leads,
      h.deals,
      h.quotations,
    ])
      m.mockReset()
  })

  it('tanpa contract.read, overview tidak dipanggil', async () => {
    run(() => useDashboardOverviewQuery())
    await flushPromises()
    expect(h.overview).not.toHaveBeenCalled()
  })

  it('dengan contract.read, overview dipanggil dan datanya diteruskan', async () => {
    h.perms.add('contract.read')
    const data = { failed_sends: [], unpaid: { count: 1 } }
    h.overview.mockResolvedValue(data)
    const q = run(() => useDashboardOverviewQuery())
    await flushPromises()
    expect(h.overview).toHaveBeenCalledTimes(1)
    expect(q.data.value).toEqual(data)
  })

  it('tanpa permission, tidak ada request terkirim', async () => {
    run(() => {
      usePendingPayoutCountQuery()
      useTenantStatusCountQuery('active')
      useRecentTenantsQuery()
      useNewLeadsQuery()
      useOpenDealsCountQuery()
      useSentQuotationsCountQuery()
      useNewSubmissionsCountQuery()
    })
    await flushPromises()
    for (const m of [h.pending, h.orgList, h.submissions, h.leads, h.deals, h.quotations])
      expect(m).not.toHaveBeenCalled()
  })

  it('settlement.manage: pending payout = meta.total', async () => {
    h.perms.add('settlement.manage')
    h.pending.mockResolvedValue({ data: [], meta: { total: 7 } })
    const q = run(() => usePendingPayoutCountQuery())
    await flushPromises()
    expect(h.pending).toHaveBeenCalledWith({ page: 1, per_page: 1 })
    expect(q.data.value).toBe(7)
  })

  it('tenant suspended memanggil list dengan filter', async () => {
    h.perms.add('platform.organization.read')
    h.orgList.mockResolvedValue({ data: [], meta: { total: 2 } })
    const q = run(() => useTenantStatusCountQuery('suspended'))
    await flushPromises()
    expect(h.orgList).toHaveBeenCalledWith({
      type: 'customer',
      status: 'suspended',
      page: 1,
      per_page: 1,
    })
    expect(q.data.value).toBe(2)
  })

  it('tenant terbaru memetakan created_at', async () => {
    h.perms.add('platform.organization.read')
    h.orgList.mockResolvedValue({ data: [{ created_at: 'a' }, { created_at: 'b' }], meta: {} })
    const q = run(() => useRecentTenantsQuery())
    await flushPromises()
    expect(h.orgList).toHaveBeenCalledWith({ type: 'customer', page: 1, per_page: 100 })
    expect(q.data.value).toEqual(['a', 'b'])
  })

  it('kiriman baru: per_page 50, status new, data.length', async () => {
    h.perms.add('landing.submission.read')
    h.submissions.mockResolvedValue({ data: [{}, {}, {}], meta: { total: 3 } })
    const q = run(() => useNewSubmissionsCountQuery())
    await flushPromises()
    expect(h.submissions).toHaveBeenCalledWith({ page: 1, per_page: 50, status: 'new' })
    expect(q.data.value).toBe(3)
  })

  it('lead baru memakai rentang 7 hari dan mengembalikan created', async () => {
    h.perms.add('lead.read')
    h.leads.mockResolvedValue({ created: { current: 4, previous: 2 } })
    const q = run(() => useNewLeadsQuery())
    await flushPromises()
    const arg = h.leads.mock.calls[0]![0]
    expect(arg.from).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(arg.to).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(q.data.value).toEqual({ current: 4, previous: 2 })
  })

  it('deal dan quotation memakai status dan meta.total', async () => {
    h.perms.add('deal.read')
    h.perms.add('quotation.read')
    h.deals.mockResolvedValue({ data: [], meta: { total: 9 } })
    h.quotations.mockResolvedValue({ data: [], meta: { total: 4 } })
    const q = run(() => [useOpenDealsCountQuery(), useSentQuotationsCountQuery()])
    await flushPromises()
    expect(h.deals).toHaveBeenCalledWith({ page: 1, per_page: 1, status: 'open' })
    expect(h.quotations).toHaveBeenCalledWith({ page: 1, per_page: 1, status: 'sent' })
    expect(q[0]!.data.value).toBe(9)
    expect(q[1]!.data.value).toBe(4)
  })
})
