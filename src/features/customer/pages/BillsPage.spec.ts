import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { BillsView, SubscriptionView } from '@/features/customer/api/self-serve.api'

const bills = vi.hoisted(() => vi.fn())
const subscription = vi.hoisted(() => vi.fn())
const push = vi.hoisted(() => vi.fn())
vi.mock('@/features/customer/api/self-serve.api', () => ({
  selfServeApi: { bills, subscription },
}))
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))

import BillsPage from './BillsPage.vue'

const invoice = (
  number: string,
  status: string,
  url = `https://x/i/${number}`,
  due_date = '2026-11-12',
) => ({ number, status, total: '112000.00', period_label: '', due_date, url })

const view: BillsView = {
  seller: { name: 'Ethernet Net' },
  invoices: [invoice('RCV-1', 'paid'), invoice('RCV-2', 'issued'), invoice('RCV-3', 'void', '')],
}

const sub = (over: Partial<SubscriptionView> = {}) =>
  ({ status: 'active', next_invoice_date: '', invoices: [], ...over }) as SubscriptionView

async function mountPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = mount(BillsPage, {
    attachTo: document.body,
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return wrapper
}

describe('BillsPage', () => {
  beforeEach(() => {
    bills.mockReset()
    subscription.mockReset()
    push.mockReset()
    subscription.mockResolvedValue(sub())
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-10T03:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('menampilkan nama penjual, ringkasan, dan seluruh tagihan', async () => {
    bills.mockResolvedValue(view)
    const wrapper = await mountPage()
    expect(wrapper.get('[data-testid="bills-seller"]').text()).toContain('Ethernet Net')
    expect(wrapper.findAll('[data-testid="bills-table"] tbody tr')).toHaveLength(3)
    expect(wrapper.text()).toContain('Perlu dibayar')
    expect(wrapper.text()).toContain('Jatuh tempo terdekat')
    expect(wrapper.text()).toContain('Sudah lunas')
    expect(wrapper.find('[data-testid="overdue-banner"]').exists()).toBe(false)
  })

  it('tombol Bayar hanya untuk tagihan terbit/lewat jatuh tempo yang punya link', async () => {
    bills.mockResolvedValue({
      ...view,
      invoices: [...view.invoices, invoice('RCV-4', 'overdue'), invoice('RCV-5', 'issued', '')],
    })
    const wrapper = await mountPage()
    const links = wrapper.findAll('[data-testid="pay-link"]')
    expect(links.map((l) => l.attributes('href'))).toEqual([
      'https://x/i/RCV-2',
      'https://x/i/RCV-4',
    ])
  })

  it('banner terlambat dengan Bayar sekarang untuk invoice terlambat pertama', async () => {
    vi.setSystemTime(new Date('2026-11-20T03:00:00Z'))
    bills.mockResolvedValue(view)
    const wrapper = await mountPage()
    const banner = wrapper.get('[data-testid="overdue-banner"]')
    expect(banner.text()).toContain('RCV-2')
    expect(banner.get('a').attributes('href')).toBe('https://x/i/RCV-2')
    expect(banner.text()).toContain('Bayar sekarang')
    expect(wrapper.text()).toContain('Terlambat')
  })

  it('filter Lunas hanya menampilkan baris paid', async () => {
    bills.mockResolvedValue(view)
    const wrapper = await mountPage()
    await wrapper.get('[data-testid="bills-filter-paid"]').trigger('click')
    const rows = wrapper.findAll('[data-testid="bills-table"] tbody tr')
    expect(rows).toHaveLength(1)
    expect(rows[0]?.text()).toContain('RCV-1')
  })

  it('Free tanpa tagihan: empty state netral dengan tombol Lihat langganan', async () => {
    bills.mockResolvedValue({ seller: null, invoices: [] })
    subscription.mockResolvedValue(sub({ status: 'free' }))
    const wrapper = await mountPage()
    const empty = wrapper.get('[data-testid="bills-empty"]')
    expect(empty.text()).toContain('Paket Free tidak punya tagihan')
    expect(wrapper.text()).not.toContain('Pilih')
    expect(wrapper.find('[data-testid="bills-table"]').exists()).toBe(false)
    await wrapper.get('[data-testid="bills-see-subscription"]').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'billing' })
  })

  it('berbayar tanpa tagihan tapi ada next_invoice_date', async () => {
    bills.mockResolvedValue({ seller: null, invoices: [] })
    subscription.mockResolvedValue(sub({ next_invoice_date: '2026-12-01' }))
    const wrapper = await mountPage()
    expect(wrapper.get('[data-testid="bills-empty"]').text()).toContain(
      'Tagihan pertama terbit 1 Des 2026',
    )
  })

  it('subscription error: Belum ada tagihan.', async () => {
    bills.mockResolvedValue({ seller: null, invoices: [] })
    subscription.mockRejectedValue(new Error('x'))
    const wrapper = await mountPage()
    expect(wrapper.get('[data-testid="bills-empty"]').text()).toContain('Belum ada tagihan.')
  })

  it('skeleton saat subscription masih dimuat, bukan empty state keliru', async () => {
    bills.mockResolvedValue({ seller: null, invoices: [] })
    subscription.mockReturnValue(new Promise(() => {}))
    const wrapper = await mountPage()
    expect(wrapper.find('[data-testid="bills-empty-loading"]').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Belum ada tagihan.')
    expect(wrapper.find('[data-testid="bills-empty"]').exists()).toBe(false)
  })

  it('banner memilih invoice terlambat tertua, due_date kosong terakhir', async () => {
    vi.setSystemTime(new Date('2026-11-20T03:00:00Z'))
    bills.mockResolvedValue({
      seller: null,
      invoices: [
        invoice('NODATE', 'overdue', 'https://x/i/NODATE', ''),
        invoice('NEW', 'issued', 'https://x/i/NEW', '2026-11-15'),
        invoice('OLD', 'issued', 'https://x/i/OLD', '2026-11-01'),
      ],
    })
    const wrapper = await mountPage()
    const banner = wrapper.get('[data-testid="overdue-banner"]')
    expect(banner.text()).toContain('OLD')
    expect(banner.get('a').attributes('href')).toBe('https://x/i/OLD')
  })

  it('menampilkan galat dan bisa memuat ulang', async () => {
    bills.mockRejectedValueOnce(new Error('boom'))
    const wrapper = await mountPage()
    expect(wrapper.get('[data-testid="bills-error"]').text()).toContain('Gagal memuat tagihan')

    bills.mockResolvedValue(view)
    await wrapper.get('[data-testid="bills-reload"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="bills-error"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-testid="bills-table"] tbody tr')).toHaveLength(3)
  })
})
