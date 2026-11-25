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
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
const can = vi.hoisted(() => vi.fn())

vi.mock('@/features/settlement/api/settlement.api', () => ({ settlementApi: api }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }))
vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ can }) }))
vi.mock('vue-router', () => ({
  RouterLink: { props: ['to'], template: '<a><slot /></a>' },
}))

import SettlementAccountPage from './SettlementAccountPage.vue'

const acct = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  organization_id: 'o1',
  bank_code: 'BCA',
  bank_name: 'Bank BCA',
  account_number: '1234567890',
  account_holder_name: 'Budi',
  status: 'verified',
  submitted_at: '2026-11-01T00:00:00Z',
  reviewed_at: null,
  review_note: '',
  ...over,
})

async function mountPage() {
  const w = mount(SettlementAccountPage, {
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

describe('SettlementAccountPage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    can.mockReturnValue(true)
    api.own.balance.mockResolvedValue({
      paid_in: '0.00',
      settled: '0.00',
      adjusted: '0.00',
      balance: '1250000.00',
    })
    api.listBanks.mockResolvedValue([{ code: 'BCA', name: 'Bank BCA' }])
    api.getPayoutAccounts.mockResolvedValue({ verified: null, pending: null, history: [] })
  })

  it('shows the verified account and balance', async () => {
    api.getPayoutAccounts.mockResolvedValue({ verified: acct(), pending: null, history: [] })
    const w = await mountPage()
    expect(w.text()).toContain('Rp 1.250.000')
    expect(w.text()).toContain('Bank BCA')
    expect(w.text()).toContain('1234567890')
    expect(w.text()).toContain('Terverifikasi')
    w.unmount()
  })

  it('shows pending badge with a cancel button', async () => {
    api.getPayoutAccounts.mockResolvedValue({
      verified: null,
      pending: acct({ id: 'p1', status: 'pending' }),
      history: [],
    })
    api.cancelPayoutAccount.mockResolvedValue({})
    const w = await mountPage()
    expect(w.text()).toContain('Menunggu verifikasi')
    const btn = w.findAll('button').find((b) => b.text() === 'Batalkan')!
    await btn.trigger('click')
    expect(api.cancelPayoutAccount).toHaveBeenCalledWith('p1')
    w.unmount()
  })

  it('shows the last rejection reason', async () => {
    api.getPayoutAccounts.mockResolvedValue({
      verified: null,
      pending: null,
      history: [acct({ status: 'rejected', review_note: 'Nama tidak sesuai' })],
    })
    const w = await mountPage()
    expect(w.text()).toContain('Nama tidak sesuai')
    w.unmount()
  })

  it('hides the submit button without payout_account.manage', async () => {
    can.mockReturnValue(false)
    const w = await mountPage()
    expect(w.text()).not.toContain('Ajukan rekening')
    w.unmount()
  })

  it('toasts on 409 pending exists', async () => {
    api.submitPayoutAccount.mockRejectedValue({
      response: { data: { code: 'PAYOUT_ACCOUNT_PENDING_EXISTS', message: 'x' } },
    })
    const w = await mountPage()
    await w
      .findAll('button')
      .find((b) => b.text() === 'Ajukan rekening')!
      .trigger('click')
    await flushPromises()
    const select = document.querySelector('select[name=bank_code]') as HTMLSelectElement
    select.value = 'BCA'
    select.dispatchEvent(new Event('change'))
    const num = document.querySelector('#account_number') as HTMLInputElement
    num.value = '1234567890'
    num.dispatchEvent(new Event('input'))
    const holder = document.querySelector('#account_holder_name') as HTMLInputElement
    holder.value = 'Budi Santoso'
    holder.dispatchEvent(new Event('input'))
    document.querySelector('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('menunggu verifikasi'))
    w.unmount()
  })
})
