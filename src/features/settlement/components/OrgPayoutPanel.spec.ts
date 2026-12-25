import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  getOrgPayoutAccounts: vi.fn(),
  listPlatformBanks: vi.fn(),
  assignPayoutAccount: vi.fn(),
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('@/features/settlement/api/settlement.api', () => ({ settlementApi: api }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }))

import OrgPayoutPanel from './OrgPayoutPanel.vue'

const body = () => document.body
function setField(name: string, value: string) {
  const e = body().querySelector<HTMLInputElement>(`[name="${name}"]`)!
  e.value = value
  e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
}

let wrapper: ReturnType<typeof mount>
async function mountPanel(canManage?: boolean) {
  wrapper = mount(OrgPayoutPanel, {
    props: { organizationId: 'org-1', ...(canManage === undefined ? {} : { canManage }) },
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
}

describe('OrgPayoutPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Bentuk respons asli BE: array PayoutAccountResponse (bukan overview).
    api.getOrgPayoutAccounts.mockResolvedValue([
      {
        id: 'a2',
        organization_id: 'org-1',
        bank_code: 'MANDIRI',
        bank_name: 'Bank Mandiri',
        account_number: '5555666677',
        account_holder_name: 'Budi',
        status: 'pending',
        submitted_at: '2026-11-05T00:00:00Z',
        reviewed_at: null,
        review_note: '',
      },
      {
        id: 'a1',
        organization_id: 'org-1',
        bank_code: 'BCA',
        bank_name: 'Bank BCA',
        account_number: '1234567890',
        account_holder_name: 'Budi',
        status: 'verified',
        submitted_at: '2026-11-01T00:00:00Z',
        reviewed_at: '2026-11-02T00:00:00Z',
        review_note: '',
      },
      {
        id: 'a0',
        organization_id: 'org-1',
        bank_code: 'BNI',
        bank_name: 'Bank BNI',
        account_number: '1111222233',
        account_holder_name: 'Budi',
        status: 'rejected',
        submitted_at: '2026-10-20T00:00:00Z',
        reviewed_at: '2026-10-21T00:00:00Z',
        review_note: 'Nama pemilik tidak cocok',
      },
    ])
    api.listPlatformBanks.mockResolvedValue([{ code: 'BCA', name: 'Bank BCA' }])
  })
  afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
  })

  it('derives verified and pending accounts from the array response', async () => {
    await mountPanel()
    const verified = wrapper.find('[data-testid="verified-account"]')
    const pending = wrapper.find('[data-testid="pending-account"]')
    expect(verified.text()).toContain('1234567890')
    expect(verified.text()).toContain('Terverifikasi')
    expect(pending.text()).toContain('5555666677')
    expect(pending.text()).toContain('Menunggu verifikasi')
    expect(wrapper.text()).not.toContain('Belum ada rekening terverifikasi.')
  })

  it('shows the account history with status, bank, number, dates and review note', async () => {
    await mountPanel()
    const rows = wrapper.findAll('[data-testid="payout-history-row"]')
    expect(rows).toHaveLength(3)
    const rejected = rows[2]!.text()
    expect(rejected).toContain('Ditolak')
    expect(rejected).toContain('Bank BNI')
    expect(rejected).toContain('1111222233')
    expect(rejected).toContain('20 Okt 2026')
    expect(rejected).toContain('21 Okt 2026')
    expect(rejected).toContain('Nama pemilik tidak cocok')
  })

  it('shows the empty state when no verified account exists', async () => {
    api.getOrgPayoutAccounts.mockResolvedValue([])
    await mountPanel()
    expect(wrapper.text()).toContain('Belum ada rekening terverifikasi.')
    expect(wrapper.find('[data-testid="payout-history-row"]').exists()).toBe(false)
  })

  it('defaults to read-only: no assign action without canManage', async () => {
    await mountPanel()
    expect(wrapper.find('[data-testid="assign-account"]').exists()).toBe(false)
  })

  it('assigns an account with a required note', async () => {
    api.assignPayoutAccount.mockResolvedValue({})
    await mountPanel(true)
    body().querySelector<HTMLElement>('[data-testid="assign-account"]')!.click()
    await flushPromises()
    body().querySelector<HTMLElement>('button[name=bank_code]')!.click()
    await flushPromises()
    body().querySelector<HTMLElement>('[role=option][data-code=BCA]')!.click()
    await flushPromises()
    setField('account_number', '9876543210')
    setField('account_holder_name', 'Siti Aminah')
    // tanpa catatan: tidak boleh terkirim
    body().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(api.assignPayoutAccount).not.toHaveBeenCalled()
    setField('note', 'Sesuai surat permohonan')
    body().querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(api.assignPayoutAccount).toHaveBeenCalledWith('org-1', {
      bank_code: 'BCA',
      account_number: '9876543210',
      account_holder_name: 'Siti Aminah',
      note: 'Sesuai surat permohonan',
    })
  })
})
