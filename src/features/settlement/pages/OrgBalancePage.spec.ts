import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  own: { balance: vi.fn(), entries: vi.fn(), exportEntries: vi.fn() },
  getPayoutAccounts: vi.fn(),
  submitPayoutAccount: vi.fn(),
  cancelPayoutAccount: vi.fn(),
  listBanks: vi.fn(),
}))
const can = vi.hoisted(() => vi.fn())

vi.mock('@/features/settlement/api/settlement.api', () => ({ settlementApi: api }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }))
vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ can }) }))
const download = vi.hoisted(() => vi.fn())
vi.mock('@/features/mikrotik/utils/preview', () => ({
  downloadBlob: download,
  parseBlobError: async (e: unknown) => e,
}))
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

  it('shows counts and the last settlement from the balance summary', async () => {
    api.own.balance.mockResolvedValue({
      paid_in: '804000.00',
      settled: '692000.00',
      adjusted: '0.00',
      balance: '112000.00',
      payment_count: 9,
      settlement_count: 1,
      last_settlement: { amount: '692000.00', occurred_at: '2026-11-17T03:05:00Z' },
    })
    const w = await mountPage()
    expect(w.get('[data-testid="metric-paid_in"]').text()).toContain('9 pembayaran')
    expect(w.get('[data-testid="metric-settled"]').text()).toContain('1 kali setor')
    const last = w.get('[data-testid="last-settlement"]').text()
    expect(last).toContain('17 Nov 2026')
    expect(last).toContain('Rp 692.000')
    w.unmount()
  })

  it('hides the last settlement when there is none', async () => {
    const w = await mountPage()
    expect(w.find('[data-testid="last-settlement"]').exists()).toBe(false)
    w.unmount()
  })

  it('sends kind and month filters to the API and resets to page 1', async () => {
    api.own.entries.mockResolvedValue({ data: [entry({ id: 'e1' })], meta: { ...meta, total: 1 } })
    const w = await mountPage()
    await w.get('[data-testid="kind-settlement"]').trigger('click')
    await flushPromises()
    expect(api.own.entries).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, kind: 'settlement' }),
    )
    const month = w.get('[data-testid="entry-month"]')
    const value = (month.findAll('option')[1]!.element as HTMLOptionElement).value
    await month.setValue(value)
    await flushPromises()
    const last = api.own.entries.mock.calls.at(-1)![0]
    expect(last.from).toBe(`${value}-01`)
    expect(last.to).toMatch(new RegExp(`^${value}-(28|29|30|31)$`))
    expect(w.get('[data-testid="kind-settlement"]').attributes('aria-pressed')).toBe('true')
    w.unmount()
  })

  it('debounces the search before calling the API', async () => {
    vi.useFakeTimers()
    try {
      const w = await mountPage()
      await w.get('[data-testid="entry-search"]').setValue('DOKU')
      expect(api.own.entries).not.toHaveBeenCalledWith(expect.objectContaining({ search: 'DOKU' }))
      await vi.advanceTimersByTimeAsync(300)
      await flushPromises()
      expect(api.own.entries).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'DOKU' }))
      w.unmount()
    } finally {
      vi.useRealTimers()
    }
  })

  it('offers a reset when filters match nothing', async () => {
    const w = await mountPage()
    await w.get('[data-testid="kind-adjustment"]').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Tidak ada transaksi yang cocok')
    await w.get('[data-testid="reset-filters"]').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Belum ada transaksi')
    w.unmount()
  })

  it('exports the filtered entries as CSV', async () => {
    api.own.entries.mockResolvedValue({ data: [entry({ id: 'e1' })], meta: { ...meta, total: 1 } })
    const blob = new Blob(['a'])
    api.own.exportEntries.mockResolvedValue(blob)
    const w = await mountPage()
    await w.get('[data-testid="kind-payment"]').trigger('click')
    await flushPromises()
    await w.get('[data-testid="export-csv"]').trigger('click')
    await flushPromises()
    expect(api.own.exportEntries).toHaveBeenCalledWith({ kind: 'payment' })
    expect(download).toHaveBeenCalledWith(blob, expect.stringMatching(/^riwayat-saldo-.*\.csv$/))
    w.unmount()
  })

  it('shows an error with retry when entries fail to load', async () => {
    api.own.entries.mockRejectedValue(new Error('boom'))
    const w = await mountPage()
    expect(w.text()).toContain('Riwayat transaksi belum dapat dimuat')
    w.unmount()
  })

  it('opens the transaction detail with the full reference', async () => {
    api.own.entries.mockResolvedValue({
      data: [
        entry({
          id: 'e1',
          kind: 'payment',
          amount: '112000.00',
          invoice_id: 'inv-1',
          provider_reference: '42d4f47f9589271935f41a193d10aa20',
        }),
      ],
      meta: { ...meta, total: 1 },
    })
    const w = await mountPage()
    expect(w.text()).toContain('42d4f47f…10aa20')
    await w.get('[data-testid="entry-open"]').trigger('click')
    await flushPromises()
    const detail = document.querySelector('[data-testid="entry-detail"]')
    expect(detail?.textContent).toContain('Pembayaran invoice online')
    expect(document.querySelector('[data-testid="detail-reference"]')?.textContent).toBe(
      '42d4f47f9589271935f41a193d10aa20',
    )
    w.unmount()
  })
})
