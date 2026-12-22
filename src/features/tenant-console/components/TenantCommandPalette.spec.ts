import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const push = vi.hoisted(() => vi.fn())
const entitlementSummary = vi.hoisted(() => vi.fn())
const contactList = vi.hoisted(() => vi.fn())
const dealList = vi.hoisted(() => vi.fn())
const invoiceList = vi.hoisted(() => vi.fn())
const secretList = vi.hoisted(() => vi.fn())

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
  useRoute: () => ({ path: '/app/dashboard' }),
}))
vi.mock('@/features/entitlements/api/entitlements.api', () => ({
  entitlementsApi: { summary: entitlementSummary },
}))
vi.mock('@/features/crm/contacts/api/contacts.api', () => ({
  contactsApi: { list: contactList },
}))
vi.mock('@/features/crm/deals/api/deals.api', () => ({
  dealsApi: { list: dealList },
}))
vi.mock('@/features/receivable/api/receivable.api', () => ({
  receivableApi: { invoices: { list: invoiceList } },
}))
vi.mock('@/features/mikrotik/api/mikrotik.api', () => ({
  mikrotikApi: { secrets: { list: secretList } },
}))

import { useAuthStore } from '@/stores/auth.store'
import { useCommandPalette } from '@/features/platform-console/composables/useCommandPalette'
import TenantCommandPalette from './TenantCommandPalette.vue'

let wrapper: VueWrapper | null = null

const ent = (feature_key: string, state: 'unlimited' | 'hidden' = 'unlimited') => ({
  feature_key,
  module: feature_key.split('.')[0],
  name: feature_key,
  state,
  reset_strategy: 'never',
  at_limit: false,
})

function mountPalette(
  permissions: string[],
  features: string[] = ['crm.enabled', 'receivable.enabled', 'mikrotik.enabled', 'landing.enabled'],
) {
  entitlementSummary.mockResolvedValue(features.map((f) => ent(f)))
  setActivePinia(createPinia())
  useAuthStore().user = { name: 'Rina', email: 'r@x.id', permissions } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(TenantCommandPalette, {
    attachTo: document.body,
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  return wrapper
}

const input = () => document.body.querySelector<HTMLInputElement>('input[role="combobox"]')!

async function type(value: string) {
  input().value = value
  input().dispatchEvent(new Event('input'))
  await vi.advanceTimersByTimeAsync(300)
  await flushPromises()
  await flushPromises()
}

describe('TenantCommandPalette', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    push.mockReset()
    contactList.mockReset().mockResolvedValue({ data: [], meta: {} })
    dealList.mockReset().mockResolvedValue({ data: [], meta: {} })
    invoiceList.mockReset().mockResolvedValue({ data: [], meta: {} })
    secretList.mockReset().mockResolvedValue({ data: [], meta: {} })
    useCommandPalette().hide()
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    vi.useRealTimers()
  })

  it('Ctrl+K membuka palette tenant dengan fokus di input dan petunjuk saat kosong', async () => {
    mountPalette(['invoice.read'])
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await flushPromises()
    expect(input()).toBeTruthy()
    expect(document.activeElement).toBe(input())
    expect(document.body.textContent).toContain(
      'Ketik untuk mencari menu, kontak, deal, invoice, atau akun PPPoE',
    )
  })

  it('menyaring menu berdasarkan entitlement dan permission, termasuk menu organisasi', async () => {
    mountPalette(
      ['invoice.read', 'organization.billing.read', 'settlement.read'],
      ['receivable.enabled'],
    )
    await flushPromises()
    useCommandPalette().show()
    await flushPromises()
    await type('saldo')
    expect(document.body.textContent).toContain('Saldo & rekening')

    await type('leads')
    expect(document.body.textContent).not.toContain('Leads')
  })

  it('tidak memanggil API yang fitur atau izinnya tidak dimiliki', async () => {
    mountPalette(['contact.read'], ['landing.enabled'])
    await flushPromises()
    useCommandPalette().show()
    await flushPromises()
    await type('andi')
    expect(contactList).not.toHaveBeenCalled()
    expect(dealList).not.toHaveBeenCalled()
    expect(invoiceList).not.toHaveBeenCalled()
    expect(secretList).not.toHaveBeenCalled()
  })

  it('mencari Kontak, Deal, Invoice, dan Akun PPPoE bila entitlement + permission terpenuhi', async () => {
    contactList.mockResolvedValue({
      data: [{ id: 'c1', first_name: 'Andi', last_name: 'Wijaya', email: 'andi@x.id' }],
      meta: {},
    })
    dealList.mockResolvedValue({
      data: [{ id: 'd1', title: 'Paket Dedicated Andi', value: '2500000' }],
      meta: {},
    })
    invoiceList.mockResolvedValue({
      data: [{ id: 'i1', invoice_number: 'INV-ANDI-01', grand_total: '350000' }],
      meta: {},
    })
    secretList.mockResolvedValue({
      data: [{ id: 's1', name: 'pppoe-andi', profile: '50mbps' }],
      meta: {},
    })

    mountPalette(['contact.read', 'deal.read', 'invoice.read', 'mikrotik_secret.read'])
    await flushPromises()
    useCommandPalette().show()
    await flushPromises()
    await type('andi')

    expect(contactList).toHaveBeenCalledWith({ page: 1, search: 'andi', per_page: 5 })
    expect(dealList).toHaveBeenCalledWith({ page: 1, search: 'andi', per_page: 5 })
    expect(invoiceList).toHaveBeenCalledWith({ page: 1, search: 'andi', per_page: 5 })
    expect(secretList).toHaveBeenCalledWith({ page: 1, q: 'andi', per_page: 5 })
    expect(document.body.textContent).toContain('Andi Wijaya')
    expect(document.body.textContent).toContain('Paket Dedicated Andi')
    expect(document.body.textContent).toContain('INV-ANDI-01')
    expect(document.body.textContent).toContain('pppoe-andi')
  })

  it('klik atau Enter menavigasi langsung ke halaman detail entitas', async () => {
    secretList.mockResolvedValue({
      data: [{ id: 's9', name: 'user-pppoe-9', profile: '20mbps' }],
      meta: {},
    })
    mountPalette(['mikrotik_secret.read'], ['mikrotik.enabled'])
    await flushPromises()
    useCommandPalette().show()
    await flushPromises()
    await type('pppoe')

    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flushPromises()
    expect(push).toHaveBeenCalledWith({ name: 'mikrotik-secret-detail', params: { id: 's9' } })
    expect(useCommandPalette().open.value).toBe(false)
  })

  it('kegagalan satu sumber tidak menjatuhkan grup lain', async () => {
    invoiceList.mockRejectedValue(new Error('boom'))
    contactList.mockResolvedValue({
      data: [{ id: 'c2', first_name: 'Siti', email: 'siti@x.id' }],
      meta: {},
    })
    mountPalette(['contact.read', 'invoice.read'])
    await flushPromises()
    useCommandPalette().show()
    await flushPromises()
    await type('siti')

    expect(document.body.textContent).toContain('Gagal memuat invoice')
    expect(document.body.textContent).toContain('Siti')
  })
})
