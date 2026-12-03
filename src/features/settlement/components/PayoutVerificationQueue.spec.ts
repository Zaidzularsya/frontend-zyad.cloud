import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  listPendingPayoutAccounts: vi.fn(),
  verifyPayoutAccount: vi.fn(),
  rejectPayoutAccount: vi.fn(),
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('@/features/settlement/api/settlement.api', () => ({ settlementApi: api }))
vi.mock('@/components/ui/toast', () => ({ useToast: () => toast }))

import PayoutVerificationQueue from './PayoutVerificationQueue.vue'

const pending = {
  id: 'pa-1',
  organization_id: 'org-1',
  organization_name: 'PT Maju Jaya',
  bank_code: 'BCA',
  bank_name: 'Bank BCA',
  account_number: '1234567890',
  account_holder_name: 'Budi Santoso',
  status: 'pending',
  submitted_at: '2026-11-20T00:00:00Z',
  reviewed_at: null,
  review_note: '',
}
const body = () => document.body
const el = (testId: string) => body().querySelector<HTMLElement>(`[data-testid="${testId}"]`)!

let wrapper: ReturnType<typeof mount>
async function mountQueue() {
  wrapper = mount(PayoutVerificationQueue, {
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

describe('PayoutVerificationQueue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.listPendingPayoutAccounts.mockResolvedValue({
      data: [pending],
      meta: { page: 1, per_page: 20, total: 1, total_pages: 1 },
    })
  })
  afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
  })

  it('lists pending accounts with organization and holder', async () => {
    await mountQueue()
    expect(wrapper.text()).toContain('PT Maju Jaya')
    expect(wrapper.text()).toContain('Budi Santoso')
    expect(wrapper.text()).toContain('1234567890')
  })

  it('verifies only after the confirm dialog', async () => {
    api.verifyPayoutAccount.mockResolvedValue({})
    await mountQueue()
    el('verify-pa-1').click()
    await flushPromises()
    expect(api.verifyPayoutAccount).not.toHaveBeenCalled()
    const confirmBtn = [...body().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Ya, verifikasi',
    )!
    confirmBtn.click()
    await flushPromises()
    expect(api.verifyPayoutAccount).toHaveBeenCalledWith('pa-1', undefined)
    expect(toast.success).toHaveBeenCalled()
  })

  it('keeps reject disabled until a reason is given', async () => {
    api.rejectPayoutAccount.mockResolvedValue({})
    await mountQueue()
    el('reject-pa-1').click()
    await flushPromises()
    expect((el('confirm-reject') as HTMLButtonElement).disabled).toBe(true)

    const input = body().querySelector<HTMLTextAreaElement>('[name="reject_note"]')!
    input.value = '   '
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    expect((el('confirm-reject') as HTMLButtonElement).disabled).toBe(true)

    input.value = 'Nama tidak sesuai'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    expect((el('confirm-reject') as HTMLButtonElement).disabled).toBe(false)
    el('confirm-reject').click()
    await flushPromises()
    expect(api.rejectPayoutAccount).toHaveBeenCalledWith('pa-1', 'Nama tidak sesuai')
  })
})
