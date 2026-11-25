import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  own: { balance: vi.fn(), entries: vi.fn() },
  getPayoutAccounts: vi.fn(),
  submitPayoutAccount: vi.fn(),
  cancelPayoutAccount: vi.fn(),
  listBanks: vi.fn(),
}))
const can = vi.hoisted(() => vi.fn())

vi.mock('@/features/settlement/api/settlement.api', () => ({ settlementApi: api }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }))
vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ can }) }))
vi.mock('vue-router', () => ({
  RouterLink: { props: ['to'], template: '<a :data-to="to"><slot /></a>' },
}))

import OrgBalancePage from './OrgBalancePage.vue'

const meta = { page: 1, per_page: 20, total: 3, total_pages: 1 }
const entry = (over: Record<string, unknown>) => ({
  id: 'e',
  organization_id: 'o',
  kind: 'payment',
  amount: '0.00',
  note: '',
  occurred_at: '2026-10-20T03:00:00Z',
  created_at: '2026-10-20T03:00:00Z',
  ...over,
})

async function mountPage() {
  const w = mount(OrgBalancePage, {
    attachTo: document.body,
    global: {
      plugins: [
        [
          VueQueryPlugin,
          { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
        ],
      ],
    },
  })
  await flushPromises()
  return w
}

describe('OrgBalancePage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    can.mockReturnValue(true)
    api.own.balance.mockResolvedValue({
      paid_in: '2000000.00',
      settled: '750000.00',
      adjusted: '0.00',
      balance: '1250000.00',
    })
    api.own.entries.mockResolvedValue({ data: [], meta: { ...meta, total: 0 } })
    api.listBanks.mockResolvedValue([{ code: 'BCA', name: 'Bank BCA' }])
    api.getPayoutAccounts.mockResolvedValue({ verified: null, pending: null, history: [] })
  })

  it('shows the balance summary with breakdown and manual-settlement note', async () => {
    const w = await mountPage()
    const text = w.text()
    expect(text).toContain('Rp 1.250.000')
    expect(text).toContain('Masuk')
    expect(text).toContain('Rp 2.000.000')
    expect(text).toContain('Disetor')
    expect(text).toContain('Rp 750.000')
    expect(text).toContain('Penyesuaian')
    expect(text).toContain('disetor manual oleh tim Zyad')
    w.unmount()
  })

  it('shows "-" and a message when the balance fails, while the account section stays', async () => {
    api.own.balance.mockRejectedValue(new Error('boom'))
    const w = await mountPage()
    expect(w.text()).toContain('Saldo belum dapat dimuat')
    expect(w.text()).toContain('Tambah rekening pencairan')
    w.unmount()
  })

  it('signs amounts: payment +, settlement −, adjustment as is', async () => {
    api.own.entries.mockResolvedValue({
      data: [
        entry({
          id: 'e1',
          kind: 'payment',
          amount: '117600.00',
          invoice_id: 'inv-9',
          provider_reference: 'DOKU-1',
        }),
        entry({
          id: 'e2',
          kind: 'settlement',
          amount: '750000.00',
          payout_account: { bank_name: 'Bank BCA', account_number_masked: '••••7890' },
        }),
        entry({ id: 'e3', kind: 'adjustment', amount: '-5000.00', note: 'Koreksi' }),
      ],
      meta,
    })
    const w = await mountPage()
    const amounts = w.findAll('[data-testid="entry-amount"]').map((a) => a.text())
    expect(amounts.some((a) => a.startsWith('+') && a.includes('117.600'))).toBe(true)
    expect(amounts.some((a) => a.startsWith('−') && a.includes('750.000'))).toBe(true)
    expect(amounts.some((a) => a.includes('-5.000') || a.includes('−5.000'))).toBe(true)
    expect(w.text()).toContain('Bank BCA ••••7890')
    expect(w.find('a[data-to="/app/billing/invoices/inv-9"]').exists()).toBe(true)
    w.unmount()
  })

  it('shows an empty state without entries', async () => {
    const w = await mountPage()
    expect(w.text()).toContain('Belum ada transaksi')
    w.unmount()
  })
})
