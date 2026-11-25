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
async function mountPanel() {
  wrapper = mount(OrgPayoutPanel, {
    props: { organizationId: 'org-1' },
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
    api.getOrgPayoutAccounts.mockResolvedValue({
      verified: {
        id: 'a1',
        organization_id: 'org-1',
        bank_code: 'BCA',
        bank_name: 'Bank BCA',
        account_number: '1234567890',
        account_holder_name: 'Budi',
        status: 'verified',
        submitted_at: '2026-11-01T00:00:00Z',
        reviewed_at: null,
        review_note: '',
      },
      pending: null,
      history: [],
    })
    api.listPlatformBanks.mockResolvedValue([{ code: 'BCA', name: 'Bank BCA' }])
  })
  afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
  })

  it('shows the verified account', async () => {
    await mountPanel()
    expect(wrapper.text()).toContain('1234567890')
  })

  it('assigns an account with a required note', async () => {
    api.assignPayoutAccount.mockResolvedValue({})
    await mountPanel()
    body().querySelector<HTMLElement>('[data-testid="assign-account"]')!.click()
    await flushPromises()
    setField('bank_code', 'BCA')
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
