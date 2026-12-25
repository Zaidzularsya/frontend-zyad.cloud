import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const summary = vi.hoisted(() => vi.fn())
const invoicesList = vi.hoisted(() => vi.fn())
const statusFn = vi.hoisted(() => vi.fn())
const push = vi.hoisted(() => vi.fn())
const manual = vi.hoisted(() => ({ enabled: true }))
const routeQuery = vi.hoisted(() => ({ value: {} as Record<string, unknown> }))
vi.mock('@/features/entitlements/api/entitlements.api', () => ({ entitlementsApi: { summary } }))
vi.mock('@/features/mikrotik/api/mikrotik.api', () => ({
  mikrotikApi: { onboarding: { customerStatus: statusFn } },
}))
vi.mock('@/features/receivable/api/receivable.api', () => ({
  receivableApi: { invoices: { list: invoicesList } },
}))
vi.mock('@/features/receivable/config/manual-creation', () => ({
  get MANUAL_CREATION_ENABLED() {
    return manual.enabled
  },
}))
vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ can: () => true }) }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/app/billing/invoices', query: routeQuery.value }),
  useRouter: () => ({ push }),
  RouterLink: { props: ['to'], template: '<a><slot /></a>' },
}))

import InvoicesPage from './InvoicesPage.vue'

const quota = (atLimit: boolean) => [
  {
    feature_key: 'receivable.max_invoices_per_month',
    module: 'receivable',
    name: 'Maks. invoice',
    state: 'quota',
    limit: 10,
    used: atLimit ? 10 : 2,
    remaining: atLimit ? 0 : 8,
    reset_strategy: 'monthly',
    at_limit: atLimit,
  },
]

const invoice = {
  id: 'inv-1',
  invoice_number: 'INV-001',
  status: 'issued',
  account: { id: 'acc-1', name: 'Budi', company_name: 'PT Maju' },
  issue_date: '2026-10-01',
  due_date: '2026-10-15',
  grand_total: '1000.00',
  balance: '1000.00',
}

async function mountPage() {
  const w = mount(InvoicesPage, {
    global: {
      plugins: [
        [
          VueQueryPlugin,
          { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
        ],
      ],
      stubs: { RouterLink: { template: '<a><slot /></a>' } },
    },
  })
  await flushPromises()
  return w
}

describe('InvoicesPage quota', () => {
  beforeEach(() => {
    push.mockClear()
    manual.enabled = true
    routeQuery.value = {}
    invoicesList.mockResolvedValue({ data: [invoice], meta: { total: 1 } })
  })

  it('?send_failed=1 mencentang filter dan mengirim send_failed ke API', async () => {
    summary.mockResolvedValue(quota(false))
    routeQuery.value = { send_failed: '1' }
    const w = await mountPage()
    expect(invoicesList).toHaveBeenLastCalledWith(expect.objectContaining({ send_failed: true }))
    expect((w.get('input[name="send_failed"]').element as HTMLInputElement).checked).toBe(true)
  })

  it('tanpa query send_failed filter tidak aktif', async () => {
    summary.mockResolvedValue(quota(false))
    const w = await mountPage()
    expect((w.get('input[name="send_failed"]').element as HTMLInputElement).checked).toBe(false)
    expect(invoicesList).toHaveBeenLastCalledWith(
      expect.objectContaining({ send_failed: undefined }),
    )
  })

  it('shows banner and upgrade button when invoice quota is full', async () => {
    summary.mockResolvedValue(quota(true))
    const w = await mountPage()
    expect(w.get('[role="status"]').text()).toContain('Kuota invoice')
    expect(w.text()).not.toContain('Invoice baru')
    await w
      .findAll('button')
      .find((b) => b.text() === 'Upgrade untuk tambah invoice')!
      .trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'billing' })
  })

  it('keeps the invoice list available when quota is full', async () => {
    summary.mockResolvedValue(quota(true))
    const w = await mountPage()
    expect(w.text()).toContain('INV-001')
  })

  it('shows normal new-invoice button when room', async () => {
    summary.mockResolvedValue(quota(false))
    const w = await mountPage()
    expect(w.find('[role="status"]').exists()).toBe(false)
    await w
      .findAll('button')
      .find((b) => b.text().includes('Invoice baru'))!
      .trigger('click')
    expect(push).toHaveBeenCalledWith('/app/billing/invoices/new')
  })

  it('hides the new-invoice button while manual creation is disabled', async () => {
    manual.enabled = false
    summary.mockResolvedValue(quota(false))
    const w = await mountPage()
    expect(w.text()).not.toContain('Invoice baru')
    expect(w.text()).toContain('INV-001')
  })
})

describe('InvoicesPage isolation badge', () => {
  const mk = (id: string, acc: string) => ({ ...invoice, id, account: { id: acc, name: acc } })
  const mikrotikOn = [{ feature_key: 'mikrotik.enabled', state: 'enabled' }]

  beforeEach(() => {
    statusFn.mockReset().mockResolvedValue([
      { account_id: 'acc-1', isolation_state: 'isolated', exempt: false, secrets: 1 },
      { account_id: 'acc-2', isolation_state: 'normal', exempt: false, secrets: 1 },
    ])
    invoicesList.mockResolvedValue({
      data: [mk('i1', 'acc-1'), mk('i2', 'acc-2'), mk('i3', 'acc-1')],
      meta: { total: 3 },
    })
  })

  it('requests status once with deduped account ids and badges the isolated account', async () => {
    summary.mockResolvedValue(mikrotikOn)
    const w = await mountPage()
    expect(statusFn).toHaveBeenCalledTimes(1)
    expect(statusFn).toHaveBeenCalledWith(['acc-1', 'acc-2'])
    expect(w.text().match(/Terisolir/g)).toHaveLength(2)
  })

  it('badges pending accounts from the same single status call', async () => {
    summary.mockResolvedValue(mikrotikOn)
    statusFn.mockResolvedValue([
      {
        account_id: 'acc-1',
        isolation_state: 'normal',
        exempt: false,
        pending_isolation: true,
        secrets: 1,
      },
      { account_id: 'acc-2', isolation_state: 'normal', exempt: false, secrets: 1 },
    ])
    const w = await mountPage()
    expect(statusFn).toHaveBeenCalledTimes(1)
    expect(w.text().match(/Menunggu Isolir/g)).toHaveLength(2)
  })

  it('does not request status or show a badge when the feature is off', async () => {
    summary.mockResolvedValue([])
    const w = await mountPage()
    expect(statusFn).not.toHaveBeenCalled()
    expect(w.text()).not.toContain('Terisolir')
  })
})

describe('InvoicesPage arrears label', () => {
  beforeEach(() => {
    summary.mockResolvedValue([])
  })

  it('labels recorded arrears and their isolation flag', async () => {
    invoicesList.mockResolvedValue({
      data: [
        { ...invoice, id: 'i1', arrears_recording_id: 'rec-1', isolir_flag: true },
        { ...invoice, id: 'i2', invoice_number: 'INV-002' },
      ],
      meta: { total: 2 },
    })
    const w = await mountPage()
    const rows = w.findAll('tbody tr')
    expect(rows[0]!.text()).toContain('Tunggakan dicatat')
    expect(rows[0]!.text()).toContain('Ikut isolir')
    expect(rows[1]!.text()).not.toContain('Tunggakan dicatat')
  })
})
