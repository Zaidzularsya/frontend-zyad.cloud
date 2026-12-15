import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  getPayoutAccounts: vi.fn(),
  submitPayoutAccount: vi.fn(),
  cancelPayoutAccount: vi.fn(),
  listBanks: vi.fn(),
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock('@/features/settlement/api/settlement.api', () => ({ settlementApi: api }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }))

import type { PayoutOverview } from '@/features/settlement/api/settlement.api'
import PayoutAccountSection from './PayoutAccountSection.vue'

const banks = [{ code: 'BCA', name: 'Bank BCA' }]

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

function mountSection(overview: PayoutOverview | undefined, canManage = true) {
  return mount(PayoutAccountSection, {
    props: { overview, canManage, banks },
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
}

const none: PayoutOverview = { verified: null, pending: null, history: [] }
const btn = (w: ReturnType<typeof mountSection>, label: string) =>
  w.findAll('button').find((b) => b.text() === label)

describe('PayoutAccountSection', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows a placeholder when there is no verified or pending account', () => {
    const w = mountSection(none)
    expect(w.text()).toContain('Tambah rekening pencairan')
    expect(w.text()).toContain('Setoran hanya bisa dikirim ke rekening yang sudah diverifikasi')
    w.unmount()
  })

  it('shows the verified card with badge and replace button', () => {
    const w = mountSection({ ...none, verified: acct() as never })
    expect(w.text()).toContain('Terverifikasi')
    expect(w.text()).toContain('•••• 7890')
    expect(btn(w, 'Ganti rekening')).toBeTruthy()
    w.unmount()
  })

  it('pending only: shows the badge and disables the submit button with a reason', () => {
    const w = mountSection({ ...none, pending: acct({ id: 'p1', status: 'pending' }) as never })
    expect(w.text()).toContain('Menunggu verifikasi')
    const submit = btn(w, 'Ajukan rekening')!
    expect(submit.attributes('disabled')).toBeDefined()
    expect(w.text()).toContain('Masih ada pengajuan yang menunggu verifikasi')
    w.unmount()
  })

  it('shows the pending card below the verified one labelled "Pengajuan baru"', () => {
    const w = mountSection({
      ...none,
      verified: acct() as never,
      pending: acct({ id: 'p1', status: 'pending' }) as never,
    })
    expect(w.text()).toContain('Pengajuan baru')
    expect(btn(w, 'Ganti rekening')!.attributes('disabled')).toBeDefined()
    w.unmount()
  })

  it('cancels the pending request', async () => {
    api.cancelPayoutAccount.mockResolvedValue({})
    const w = mountSection({ ...none, pending: acct({ id: 'p1', status: 'pending' }) as never })
    await btn(w, 'Batalkan')!.trigger('click')
    await flushPromises()
    expect(api.cancelPayoutAccount).toHaveBeenCalledWith('p1')
    w.unmount()
  })

  it('shows the last rejection reason', () => {
    const w = mountSection({
      ...none,
      history: [acct({ status: 'rejected', review_note: 'Nama tidak sesuai' }) as never],
    })
    expect(w.text()).toContain('Nama tidak sesuai')
    w.unmount()
  })

  it('does not show a rejection older than the verified account', () => {
    const w = mountSection({
      verified: acct({ submitted_at: '2026-11-10T00:00:00Z' }) as never,
      pending: null,
      history: [
        acct({
          id: 'r',
          status: 'rejected',
          review_note: 'Lama',
          submitted_at: '2026-11-01T00:00:00Z',
        }) as never,
      ],
    })
    // Catatan tetap ada di riwayat; yang tidak boleh muncul adalah banner penolakan.
    expect(w.find('[role="alert"]').exists()).toBe(false)
    w.unmount()
  })

  it('renders no action buttons without canManage', () => {
    const w = mountSection({ ...none, verified: acct() as never }, false)
    expect(w.text()).not.toContain('Ganti rekening')
    expect(w.text()).not.toContain('Ajukan rekening')
    expect(w.text()).not.toContain('Batalkan')
    w.unmount()
  })

  it('keeps the history collapsed by default and lists items', () => {
    const w = mountSection({
      ...none,
      history: [acct({ status: 'cancelled' }) as never],
    })
    const details = w.find('details')
    expect(details.exists()).toBe(true)
    expect(details.attributes('open')).toBeUndefined()
    expect(details.text()).toContain('Riwayat pengajuan rekening')
    expect(details.text()).toContain('Dibatalkan')
    w.unmount()
  })

  it('shows the history count, masks numbers and shows the review note', () => {
    const w = mountSection({
      ...none,
      history: [
        acct({
          id: 'h1',
          status: 'rejected',
          review_note: 'Nama tidak sesuai',
          reviewed_at: '2026-11-02T03:00:00Z',
        }) as never,
        acct({ id: 'h2', status: 'superseded' }) as never,
      ],
    })
    expect(w.get('[data-testid="history-count"]').text()).toBe('2')
    const details = w.get('details')
    expect(details.text()).toContain('•••• 7890')
    expect(details.text()).not.toContain('1234567890')
    expect(w.findAll('[data-testid="history-note"]')).toHaveLength(1)
    expect(w.get('[data-testid="history-note"]').text()).toContain('Nama tidak sesuai')
    w.unmount()
  })

  it('toasts on 409 pending exists when submitting', async () => {
    api.submitPayoutAccount.mockRejectedValue({
      response: { data: { code: 'PAYOUT_ACCOUNT_PENDING_EXISTS', message: 'x' } },
    })
    const w = mountSection(none)
    await btn(w, 'Ajukan rekening')!.trigger('click')
    await flushPromises()
    ;(document.querySelector('button[name=bank_code]') as HTMLButtonElement).click()
    await flushPromises()
    ;(document.querySelector('[role=option][data-code=BCA]') as HTMLElement).click()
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

  it('placeholder is a button that opens the form when canManage', async () => {
    const w = mountSection(none)
    const placeholder = w.findAll('button').find((b) => b.text().includes('Tambah rekening'))!
    await placeholder.trigger('click')
    await flushPromises()
    expect(document.querySelector('form')).toBeTruthy()
    w.unmount()
  })

  it('placeholder without canManage is plain text without "Tambah"', () => {
    const w = mountSection(none, false)
    expect(w.findAll('button')).toHaveLength(0)
    expect(w.text()).not.toContain('Tambah')
    expect(w.text()).toContain('Belum ada rekening pencairan')
    w.unmount()
  })

  it('hides the rejection while a pending request exists', () => {
    const w = mountSection({
      verified: null,
      pending: acct({ id: 'p1', status: 'pending' }) as never,
      history: [acct({ id: 'r', status: 'rejected', review_note: 'Ditolak karena X' }) as never],
    })
    expect(w.find('[role="alert"]').exists()).toBe(false)
    w.unmount()
  })
})
