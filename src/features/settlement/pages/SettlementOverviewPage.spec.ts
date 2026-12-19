import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

import { useAuthStore } from '@/stores/auth.store'

const list = vi.hoisted(() => vi.fn())
const entries = vi.hoisted(() => vi.fn())
const record = vi.hoisted(() => vi.fn())
const payoutApi = vi.hoisted(() => ({
  listPendingPayoutAccounts: vi.fn(),
  getOrgPayoutAccounts: vi.fn(),
  listPlatformBanks: vi.fn(),
}))
vi.mock('@/features/settlement/api/settlement.api', () => ({
  settlementApi: { platform: { list, entries, record }, ...payoutApi },
}))

const routeQuery = vi.hoisted(() => ({ value: {} as Record<string, unknown> }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery.value }),
}))

import SettlementOverviewPage from './SettlementOverviewPage.vue'

const org = {
  organization_id: 'org-1',
  organization_name: 'PT Maju Jaya',
  paid_in: '1500000.00',
  settled: '500000.00',
  adjusted: '0.00',
  balance: '1000000.00',
  payout_account: {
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
  has_pending_payout_account: false,
}
const meta = { page: 1, per_page: 20, total: 1, total_pages: 1 }

let wrapper: VueWrapper
const body = () => document.body

async function mountPage(permissions: string[] = ['settlement.read', 'settlement.manage']) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useAuthStore().user = { id: 'u1', roles: [], permissions } as never
  wrapper = mount(SettlementOverviewPage, {
    attachTo: document.body,
    global: {
      plugins: [
        pinia,
        [
          VueQueryPlugin,
          { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
        ],
      ],
    },
  })
  await flushPromises()
}

async function openDetail() {
  await wrapper.find('[data-testid="open-org-1"]').trigger('click')
  await flushPromises()
}

function setField(name: string, value: string) {
  const el = body().querySelector<HTMLInputElement>(`[name="${name}"]`)!
  el.value = value
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

function click(testId: string) {
  body().querySelector<HTMLElement>(`[data-testid="${testId}"]`)!.click()
}

describe('SettlementOverviewPage tab dari URL', () => {
  beforeEach(() => {
    list.mockResolvedValue({ data: [org], meta })
    payoutApi.listPendingPayoutAccounts.mockResolvedValue({ data: [], meta })
  })
  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
    payoutApi.listPendingPayoutAccounts.mockReset()
  })

  it('?tab=verification membuka tab verifikasi', async () => {
    routeQuery.value = { tab: 'verification' }
    await mountPage()
    const t = body().querySelector('[data-testid="tab-verification"]')!
    expect(t.getAttribute('aria-selected')).toBe('true')
  })

  it('?tab=xyz jatuh ke tab saldo', async () => {
    routeQuery.value = { tab: 'xyz' }
    await mountPage()
    expect(
      body().querySelector('[data-testid="tab-balances"]')!.getAttribute('aria-selected'),
    ).toBe('true')
    expect(
      body().querySelector('[data-testid="tab-verification"]')!.getAttribute('aria-selected'),
    ).toBe('false')
  })

  it('?tab=verification tanpa settlement.manage tetap tab saldo', async () => {
    routeQuery.value = { tab: 'verification' }
    await mountPage(['settlement.read'])
    expect(
      body().querySelector('[data-testid="tab-balances"]')!.getAttribute('aria-selected'),
    ).toBe('true')
  })
})

describe('SettlementOverviewPage', () => {
  beforeEach(() => {
    routeQuery.value = {}
    list.mockResolvedValue({ data: [org], meta })
    entries.mockResolvedValue({
      data: [
        {
          id: 'e1',
          organization_id: 'org-1',
          kind: 'settlement',
          amount: '500000.00',
          note: 'Transfer Okt',
          occurred_at: '2026-10-20T00:00:00Z',
          created_at: '2026-10-20T00:00:00Z',
          payout_account: { bank_name: 'Bank BCA', account_number_masked: '••••7890' },
        },
        {
          id: 'e0',
          organization_id: 'org-1',
          kind: 'payment',
          amount: '1500000.00',
          provider_reference: 'DOKU-1',
          note: '',
          occurred_at: '2026-10-19T00:00:00Z',
          created_at: '2026-10-19T00:00:00Z',
          payout_account: null,
        },
      ],
      meta,
    })
    record.mockReset()
    payoutApi.listPendingPayoutAccounts.mockResolvedValue({ data: [], meta })
    payoutApi.getOrgPayoutAccounts.mockResolvedValue([])
    payoutApi.listPlatformBanks.mockResolvedValue([])
  })
  afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
  })

  it('renders balances as formatted money', async () => {
    await mountPage()
    const text = wrapper.text()
    expect(text).toContain('PT Maju Jaya')
    expect(text).toContain('Rp 1.500.000')
    expect(text).toContain('Rp 500.000')
    expect(text).toContain('Rp 1.000.000')
  })

  it('settlement.read saja: tanpa form catat dan tanpa antrean verifikasi', async () => {
    await mountPage(['settlement.read'])
    expect(wrapper.find('[data-testid="tab-verification"]').exists()).toBe(false)
    await openDetail()
    expect(body().querySelector('[data-testid="submit-entry"]')).toBeNull()
    expect(body().querySelector('[data-testid="assign-account"]')).toBeNull()
    expect(body().querySelector('[data-testid="kind-adjustment"]')).toBeNull()
    expect(body().textContent).toContain('Transfer Okt')
    expect(payoutApi.listPendingPayoutAccounts).not.toHaveBeenCalled()
  })

  it('settlement.manage: form catat dan tab verifikasi tersedia', async () => {
    await mountPage()
    expect(wrapper.find('[data-testid="tab-verification"]').exists()).toBe(true)
    await openDetail()
    expect(body().querySelector('[data-testid="submit-entry"]')).not.toBeNull()
    expect(body().querySelector('[data-testid="assign-account"]')).not.toBeNull()
  })

  it('searches by organization name', async () => {
    await mountPage()
    await wrapper.find('input[type="search"]').setValue('maju')
    await flushPromises()
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'maju', page: 1 }))
  })

  it('lists entries in the detail drawer', async () => {
    await mountPage()
    await openDetail()
    expect(entries).toHaveBeenCalledWith('org-1', expect.objectContaining({ page: 1 }))
    expect(body().textContent).toContain('Transfer Okt')
    const accounts = body().querySelectorAll('[data-testid="entry-payout-account"]')
    expect(accounts).toHaveLength(1)
    expect(accounts[0]!.textContent?.trim()).toBe('Bank BCA ••••7890')
  })

  it('asks for confirmation with org name and amount before posting a setoran', async () => {
    record.mockResolvedValue({})
    await mountPage()
    await openDetail()
    setField('amount', '250000')
    click('submit-entry')
    await flushPromises()
    expect(record).not.toHaveBeenCalled()
    const confirm = body().querySelector('[role="dialog"][aria-label="Konfirmasi setoran"]')!
    expect(confirm.textContent).toContain('PT Maju Jaya')
    expect(confirm.textContent).toContain('Rp 250.000')

    click('confirm-entry')
    await flushPromises()
    expect(record).toHaveBeenCalledTimes(1)
    const [orgId, payload] = record.mock.calls[0]!
    expect(orgId).toBe('org-1')
    expect(payload).toEqual({
      kind: 'settlement',
      amount: '250000.00',
      note: '',
      occurred_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T00:00:00\+07:00$/),
    })
  })

  it('shows the Indonesian error when setoran exceeds balance', async () => {
    record.mockRejectedValue({ response: { data: { code: 'SETTLEMENT_EXCEEDS_BALANCE' } } })
    await mountPage()
    await openDetail()
    setField('amount', '9000000')
    click('submit-entry')
    await flushPromises()
    click('confirm-entry')
    await flushPromises()
    expect(body().textContent).toContain('Setoran melebihi saldo yang tersisa')
  })

  it('blocks an adjustment without a note and never posts', async () => {
    await mountPage()
    await openDetail()
    click('kind-adjustment')
    await flushPromises()
    setField('amount', '-1000')
    click('submit-entry')
    await flushPromises()
    expect(body().textContent).toContain('Catatan wajib diisi untuk penyesuaian')
    expect(record).not.toHaveBeenCalled()
  })

  it('accepts a negative adjustment with a note (after confirmation)', async () => {
    record.mockResolvedValue({})
    await mountPage()
    await openDetail()
    click('kind-adjustment')
    await flushPromises()
    setField('amount', '-1000')
    setField('note', 'koreksi salah catat')
    click('submit-entry')
    await flushPromises()
    click('confirm-entry')
    await flushPromises()
    expect(record).toHaveBeenCalledWith(
      'org-1',
      expect.objectContaining({
        kind: 'adjustment',
        amount: '-1000.00',
        note: 'koreksi salah catat',
      }),
    )
  })

  it('refetches balances and entries after success', async () => {
    record.mockResolvedValue({})
    await mountPage()
    await openDetail()
    const listCalls = list.mock.calls.length
    const entryCalls = entries.mock.calls.length
    setField('amount', '1000')
    click('submit-entry')
    await flushPromises()
    click('confirm-entry')
    await flushPromises()
    expect(list.mock.calls.length).toBeGreaterThan(listCalls)
    expect(entries.mock.calls.length).toBeGreaterThan(entryCalls)
  })

  it('shows the masked-free account column and a pending badge', async () => {
    list.mockResolvedValue({
      data: [
        org,
        {
          ...org,
          organization_id: 'org-2',
          organization_name: 'CV Baru',
          payout_account: null,
          has_pending_payout_account: true,
        },
      ],
      meta,
    })
    await mountPage()
    expect(wrapper.text()).toContain('Bank BCA')
    expect(wrapper.text()).toContain('1234567890')
    expect(wrapper.text()).toContain('Belum ada rekening')
    expect(wrapper.find('[data-testid="pending-badge-org-2"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="pending-badge-org-1"]').exists()).toBe(false)
  })

  it('disables setoran without a verified account but keeps adjustment available', async () => {
    list.mockResolvedValue({
      data: [{ ...org, payout_account: null }],
      meta,
    })
    record.mockResolvedValue({})
    await mountPage()
    await openDetail()
    const settlementBtn = body().querySelector<HTMLButtonElement>(
      '[data-testid="kind-settlement"]',
    )!
    expect(settlementBtn.disabled).toBe(true)
    expect(body().textContent).toContain('Organisasi belum punya rekening terverifikasi')

    click('kind-adjustment')
    await flushPromises()
    setField('amount', '-1000')
    setField('note', 'koreksi')
    click('submit-entry')
    await flushPromises()
    click('confirm-entry')
    await flushPromises()
    expect(record).toHaveBeenCalledWith('org-1', expect.objectContaining({ kind: 'adjustment' }))
  })

  it('shows a message when the server rejects setoran with PAYOUT_ACCOUNT_NOT_VERIFIED', async () => {
    record.mockRejectedValue({ response: { data: { code: 'PAYOUT_ACCOUNT_NOT_VERIFIED' } } })
    await mountPage()
    await openDetail()
    setField('amount', '1000')
    click('submit-entry')
    await flushPromises()
    click('confirm-entry')
    await flushPromises()
    expect(body().textContent).toContain('Organisasi belum punya rekening terverifikasi')
  })

  it('switches to the verification queue tab', async () => {
    await mountPage()
    await wrapper.find('[data-testid="tab-verification"]').trigger('click')
    await flushPromises()
    expect(payoutApi.listPendingPayoutAccounts).toHaveBeenCalled()
  })
})
