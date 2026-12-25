import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const pipelinesList = vi.hoisted(() => vi.fn())
const dealsList = vi.hoisted(() => vi.fn())
const dealCreate = vi.hoisted(() => vi.fn())
const dealUpdate = vi.hoisted(() => vi.fn())
const dealDelete = vi.hoisted(() => vi.fn())
const dealMoveStage = vi.hoisted(() => vi.fn())
const dealCloseWon = vi.hoisted(() => vi.fn())
const dealCloseLost = vi.hoisted(() => vi.fn())
const companiesList = vi.hoisted(() => vi.fn())
const usersList = vi.hoisted(() => vi.fn())
const toastSuccess = vi.hoisted(() => vi.fn())
const toastError = vi.hoisted(() => vi.fn())

vi.mock('vue-router', () => ({
  useRoute: () => ({ name: 'crm-deals', query: {} }),
  RouterLink: { props: ['to'], template: '<a><slot /></a>' },
}))
vi.mock('@/features/crm/pipelines/api/pipelines.api', () => ({
  pipelinesApi: { list: pipelinesList },
}))
vi.mock('@/features/crm/deals/api/deals.api', () => ({
  dealsApi: {
    list: dealsList,
    create: dealCreate,
    update: dealUpdate,
    delete: dealDelete,
    moveStage: dealMoveStage,
    closeWon: dealCloseWon,
    closeLost: dealCloseLost,
  },
}))
vi.mock('@/features/crm/companies/api/companies.api', () => ({
  companiesApi: { list: companiesList },
}))
vi.mock('@/features/users/api/users.api', () => ({
  usersApi: { list: usersList },
}))
vi.mock('@/features/entitlements/api/entitlements.api', () => ({
  entitlementsApi: { summary: vi.fn().mockResolvedValue([]) },
}))
vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ success: toastSuccess, error: toastError, dismiss: vi.fn(), toasts: [] }),
}))

import { useAuthStore } from '@/stores/auth.store'
import DealsPage from './DealsPage.vue'

const samplePipeline = {
  id: 'p1',
  name: 'Penjualan Utama',
  is_default: true,
  stages: [
    { id: 's1', name: 'Prospek', position: 0, probability: '15', is_won: false, is_lost: false },
    { id: 's2', name: 'Proposal', position: 1, probability: '60', is_won: false, is_lost: false },
    { id: 's3', name: 'Menang', position: 2, probability: '100', is_won: true, is_lost: false },
    { id: 's4', name: 'Kalah', position: 3, probability: '0', is_won: false, is_lost: true },
  ],
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
}

const sampleDeals = [
  {
    id: 'd1',
    pipeline_id: 'p1',
    stage_id: 's1',
    company_id: 'c1',
    owner_user_id: 'u1',
    title: 'Internet Kantor 100 Mbps',
    value: '3500000',
    currency: 'IDR',
    status: 'open',
    description: 'Kirim proposal besok',
    created_at: '2026-12-20T00:00:00Z',
    updated_at: '2026-12-20T00:00:00Z',
  },
  {
    id: 'd2',
    pipeline_id: 'p1',
    stage_id: 's2',
    company_id: 'c2',
    owner_user_id: 'u2',
    title: 'Dedicated Fiber 200 Mbps',
    value: '7000000',
    currency: 'IDR',
    status: 'open',
    description: 'Konfirmasi jadwal survei',
    created_at: '2026-12-19T00:00:00Z',
    updated_at: '2026-12-19T00:00:00Z',
  },
]

async function mountDealsPage(
  permissions = ['deal.read', 'pipeline.read', 'company.read', 'user.read'],
) {
  setActivePinia(createPinia())
  useAuthStore().user = { id: 'u1', name: 'Rina', email: 'r@x.id', roles: [], permissions } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = mount(DealsPage, {
    attachTo: document.body,
    global: {
      plugins: [[VueQueryPlugin, { queryClient: client }]],
      stubs: {
        RouterLink: { props: ['to'], template: '<a><slot /></a>' },
        DealContactField: { template: '<div data-test="contact-field" />' },
        QuotaLimitBanner: true,
        QuotaActionButton: {
          props: ['label', 'disabled'],
          emits: ['click'],
          template:
            '<button type="button" :disabled="disabled" @click="$emit(\'click\')">{{ label }}</button>',
        },
      },
    },
  })
  await flushPromises()
  await flushPromises()
  return wrapper
}

describe('DealsPage (Sales Pipeline UX)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    pipelinesList.mockResolvedValue({ data: [samplePipeline], meta: { total: 1 } })
    dealsList.mockImplementation(({ status }: { status?: string }) => {
      if (status === 'open') return Promise.resolve({ data: sampleDeals, meta: { total: 2 } })
      return Promise.resolve({ data: [], meta: { total: 0 } })
    })
    companiesList.mockResolvedValue({
      data: [
        { id: 'c1', name: 'PT Maju Bersama' },
        { id: 'c2', name: 'CV Sinar Nusantara' },
      ],
      meta: { total: 2 },
    })
    usersList.mockResolvedValue({
      data: [
        { id: 'u1', name: 'Rina' },
        { id: 'u2', name: 'Andi' },
      ],
      meta: { total: 2 },
    })
    dealMoveStage.mockResolvedValue({ ...sampleDeals[0], stage_id: 's2' })
    dealDelete.mockResolvedValue({})
  })

  it('menampilkan panduan "Apa itu Sales Pipeline?", legend stage, summary cards, dan kartu deal lengkap', async () => {
    const w = await mountDealsPage()
    const text = w.text()
    expect(text).toContain('Peluang Penjualan (Sales Pipeline)')
    expect(text).toContain('Apa itu Sales Pipeline?')
    expect(text).toContain('Arti Tahap (Stage)')
    expect(text).toContain('Total Peluang')
    expect(text).toContain('Nilai Pipeline')
    expect(text).toContain('Menang Bulan Ini')
    expect(text).toContain('Internet Kantor 100 Mbps')
    expect(text).toContain('PT Maju Bersama')
    expect(text).toContain('Kirim proposal besok')
    w.unmount()
  })

  it('toggle Board dan Tabel serta search & filter bekerja dengan benar', async () => {
    const w = await mountDealsPage()
    const tableBtn = w.findAll('button').find((b) => b.text().includes('Tabel'))!
    await tableBtn.trigger('click')
    expect(w.find('table').exists()).toBe(true)
    expect(w.text()).toContain('Internet Kantor 100 Mbps')
    expect(w.text()).toContain('Dedicated Fiber 200 Mbps')

    const searchInput = w.get('input[type="search"]')
    await searchInput.setValue('Dedicated')
    expect(w.text()).not.toContain('Internet Kantor 100 Mbps')
    expect(w.text()).toContain('Dedicated Fiber 200 Mbps')

    await searchInput.setValue('tidak-ada-sama-sekali')
    expect(w.text()).toContain('Tidak ada peluang yang cocok dengan filter')
    expect(w.find('[role="img"]').exists()).toBe(true)
    w.unmount()
  })

  it('klik nama peluang membuka side drawer detail dan tombol Hapus membuka dialog konfirmasi bernama deal', async () => {
    const w = await mountDealsPage()
    const titleBtn = w
      .findAll('button')
      .find((b) => b.text().trim() === 'Internet Kantor 100 Mbps')!
    await titleBtn.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('Estimasi Nilai Peluang')
    expect(document.body.textContent).toContain('Kirim proposal besok')

    const deleteBtn = w.get('button[aria-label="Hapus peluang Internet Kantor 100 Mbps"]')
    await deleteBtn.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('Hapus peluang penjualan?')
    expect(document.body.textContent).toContain('Internet Kantor 100 Mbps')

    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Hapus Peluang'),
    )!
    confirmBtn.click()
    await flushPromises()
    expect(dealDelete).toHaveBeenCalledWith('d1')
    w.unmount()
  })

  it('memindah tahap memanggil moveStage dan menampilkan toast dengan tombol Urungkan (Undo)', async () => {
    const w = await mountDealsPage()
    const stageSelect = w.get('select[aria-label="Ubah tahap untuk Internet Kantor 100 Mbps"]')
    await stageSelect.setValue('s2')
    await flushPromises()

    expect(dealMoveStage).toHaveBeenCalledWith('d1', 's2')
    expect(toastSuccess).toHaveBeenCalled()
    const [msg, action] = toastSuccess.mock.calls[0] as [string, { label: string; run: () => void }]
    expect(msg).toContain('Proposal')
    expect(action.label).toBe('Urungkan')

    action.run()
    await flushPromises()
    expect(dealMoveStage).toHaveBeenLastCalledWith('d1', 's1')
    w.unmount()
  })

  it('menampilkan ilustrasi empty state saat belum ada deal dan ilustrasi error saat gagal memuat', async () => {
    dealsList.mockResolvedValue({ data: [], meta: { total: 0 } })
    const emptyW = await mountDealsPage()
    expect(emptyW.text()).toContain('Belum ada peluang penjualan di pipeline ini')
    expect(emptyW.find('[role="img"]').exists()).toBe(true)
    emptyW.unmount()

    dealsList.mockRejectedValue(new Error('network error'))
    const errW = await mountDealsPage()
    expect(errW.text()).toContain('Gagal memuat papan Sales Pipeline')
    expect(errW.text()).toContain('Coba lagi')
    errW.unmount()
  })
})
