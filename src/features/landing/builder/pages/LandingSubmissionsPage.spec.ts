import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'
import { reactive } from 'vue'

const api = vi.hoisted(() => ({
  listSubmissions: vi.fn(),
  updateSubmissionStatus: vi.fn(),
  listSubmissionNotes: vi.fn(),
  addSubmissionNote: vi.fn(),
  deleteSubmission: vi.fn(),
  retrySubmissionCrmSync: vi.fn(),
  getPages: vi.fn(),
}))

const hiddenFeatures = vi.hoisted(() => ({ set: new Set<string>() }))
const routeState = vi.hoisted(() => ({
  name: 'landing-pages-submissions',
  query: {} as Record<string, string>,
}))

vi.mock('@/features/landing/shared/api/landing.api', () => ({ landingApi: api }))
vi.mock('@/features/entitlements/composables/useHiddenFeatures', () => ({
  useHiddenFeatures: () => (key: string) => hiddenFeatures.set.has(key),
}))
vi.mock('vue-router', () => ({
  useRoute: () => reactive(routeState),
}))

import { useAuthStore } from '@/stores/auth.store'
import LandingSubmissionsPage from './LandingSubmissionsPage.vue'

function sub(over: Record<string, unknown> = {}) {
  return {
    id: 's1',
    landing_page_id: 'p1',
    form_id: 'f1',
    reference: 'REF-1',
    status: 'new',
    submitted_data: {
      name: 'Budi',
      email: 'budi@example.com',
      phone: '0812345678',
      message: 'Saya tertarik pasang paket 50 Mbps.',
      paket: 'Home 50 Mbps',
    },
    source_url: 'https://contoh.zyad.cloud/harga',
    referrer: '',
    utm_source: 'instagram',
    utm_medium: '',
    utm_campaign: 'promo-desember',
    utm_term: '',
    utm_content: '',
    submitted_at: '2026-10-07T03:00:00Z',
    updated_at: '2026-10-07T03:00:00Z',
    crm_lead_id: null,
    crm_sync_status: 'skipped',
    crm_sync_error: null,
    ...over,
  }
}

function listOf(data: unknown[], total = data.length) {
  return {
    data,
    meta: {
      page: 1,
      per_page: 20,
      total,
      total_pages: total > 0 ? Math.ceil(total / 20) : 0,
      has_more: data.length < total,
    },
  }
}

let queryClient: QueryClient

function mountPage(
  permissions: string[] = [
    'landing.submission.read',
    'landing.submission.update',
    'landing.submission.delete',
    'lead.read',
  ],
) {
  const auth = useAuthStore()
  auth.user = { id: 'u1', name: 'U', email: 'u@x.com', permissions } as never
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return mount(LandingSubmissionsPage, {
    attachTo: document.body,
    global: {
      plugins: [[VueQueryPlugin, { queryClient }]],
      stubs: {
        Teleport: true,
        RouterLink: {
          props: ['to'],
          template: '<a class="lead-link" :data-to="JSON.stringify(to)"><slot /></a>',
        },
      },
    },
  })
}

describe('LandingSubmissionsPage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    hiddenFeatures.set = new Set()
    routeState.name = 'landing-pages-submissions'
    routeState.query = {}
    api.getPages.mockResolvedValue({
      data: [
        { id: 'p1', title: 'Beranda' },
        { id: 'p2', title: 'Harga' },
      ],
    })
    api.listSubmissions.mockResolvedValue(listOf([]))
    api.listSubmissionNotes.mockResolvedValue([])
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('menampilkan empty state saat belum ada kiriman', async () => {
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('Kiriman Formulir')
    expect(wrapper.text()).toContain('Belum ada kiriman formulir')
  })

  it('menampilkan error state beserta tombol coba lagi saat gagal memuat', async () => {
    api.listSubmissions.mockRejectedValueOnce(new Error('boom'))
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('Gagal memuat kiriman formulir')
    expect(wrapper.text()).not.toContain('Belum ada kiriman formulir')

    api.listSubmissions.mockResolvedValueOnce(listOf([sub()]))
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Coba lagi'))!
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Budi')
  })

  it('menampilkan status kotak masuk dan keempat status CRM saat fitur CRM aktif', async () => {
    api.listSubmissions.mockResolvedValue(
      listOf([
        sub({ id: 's1', status: 'converted', crm_sync_status: 'created', crm_lead_id: 'l1' }),
        sub({
          id: 's2',
          status: 'converted',
          crm_sync_status: 'merged',
          crm_lead_id: 'l2',
          submitted_data: {},
        }),
        sub({ id: 's3', status: 'new', crm_sync_status: 'skipped' }),
        sub({
          id: 's4',
          status: 'new',
          crm_sync_status: 'failed',
          crm_sync_error: 'PIC lead belum diatur',
        }),
      ]),
    )
    const wrapper = mountPage()
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('Masuk CRM')
    expect(text).toContain('Baru')
    expect(text).toContain('Lead dibuat')
    expect(text).toContain('Digabung ke lead')
    expect(text).toContain('Tidak dikirim')
    expect(text).toContain('Gagal')
    expect(text).toContain('PIC lead belum diatur')
    expect(text).toContain('Budi')
    expect(text).toContain('Beranda')
    const links = wrapper.findAll('a.lead-link')
    expect(links).toHaveLength(2)
    expect(links[0]!.attributes('data-to')).toContain('crm-lead-detail')
    expect(links[0]!.attributes('data-to')).toContain('l1')
  })

  it('menyembunyikan kolom dan filter CRM bagi tenant tanpa fitur crm.enabled', async () => {
    hiddenFeatures.set = new Set(['crm.enabled'])
    api.listSubmissions.mockResolvedValue(
      listOf([sub({ id: 's3', status: 'new', crm_sync_status: 'skipped' })]),
    )
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).not.toContain('Sinkron CRM')
    expect(wrapper.text()).not.toContain('Tidak dikirim')
    expect(wrapper.text()).toContain('Baru')
  })

  it('mengubah status kiriman menjadi sudah ditinjau dan meng-invalidate cache antrean', async () => {
    api.listSubmissions.mockResolvedValue(listOf([sub({ id: 's1', status: 'new' })]))
    api.updateSubmissionStatus.mockResolvedValue(sub({ id: 's1', status: 'contacted' }))
    const wrapper = mountPage()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    await flushPromises()

    const btn = wrapper.findAll('button').find((b) => b.text().includes('Tandai ditinjau'))!
    await btn.trigger('click')
    await flushPromises()

    expect(api.updateSubmissionStatus).toHaveBeenCalledWith('s1', 'contacted')
    expect(invalidateSpy).toHaveBeenCalled()
    expect(wrapper.text()).toContain('Sudah ditinjau')
  })

  it('membaca filter status awal dari query URL (?status=new)', async () => {
    routeState.query = { status: 'new' }
    mountPage()
    await flushPromises()
    expect(api.listSubmissions).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'new', page: 1, per_page: 20 }),
    )
  })

  it('membuka drawer detail yang menampilkan seluruh field custom, UTM, kontak WA, dan catatan', async () => {
    api.listSubmissions.mockResolvedValue(listOf([sub({ id: 's1' })]))
    api.listSubmissionNotes.mockResolvedValueOnce([
      {
        id: 'n1',
        submission_id: 's1',
        note: 'Sudah dihubungi via WA',
        created_by: 'u1',
        created_at: '2026-10-07T04:00:00Z',
        updated_at: '2026-10-07T04:00:00Z',
      },
    ])
    const wrapper = mountPage()
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Detail')!
      .trigger('click')
    await flushPromises()

    expect(api.listSubmissionNotes).toHaveBeenCalledWith('s1')
    expect(wrapper.text()).toContain('Saya tertarik pasang paket 50 Mbps.')
    expect(wrapper.text()).toContain('Home 50 Mbps')
    expect(wrapper.text()).toContain('promo-desember')
    expect(wrapper.text()).toContain('Sudah dihubungi via WA')
    const waLink = wrapper.find('a[href="https://wa.me/62812345678"]')
    expect(waLink.exists()).toBe(true)

    api.addSubmissionNote.mockResolvedValueOnce(undefined)
    api.listSubmissionNotes.mockResolvedValueOnce([
      {
        id: 'n2',
        submission_id: 's1',
        note: 'Follow up besok pagi',
        created_by: 'u1',
        created_at: '2026-10-07T05:00:00Z',
        updated_at: '2026-10-07T05:00:00Z',
      },
    ])
    await wrapper.find('#submission-note-input').setValue('Follow up besok pagi')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(api.addSubmissionNote).toHaveBeenCalledWith('s1', 'Follow up besok pagi')
    expect(wrapper.text()).toContain('Follow up besok pagi')
  })

  it('mengirim ulang kiriman gagal ke CRM dan memperbarui baris', async () => {
    api.listSubmissions.mockResolvedValue(
      listOf([
        sub({ id: 's4', status: 'new', crm_sync_status: 'failed', crm_sync_error: 'PIC kosong' }),
      ]),
    )
    api.retrySubmissionCrmSync.mockResolvedValue(
      sub({ id: 's4', status: 'converted', crm_sync_status: 'created', crm_lead_id: 'l9' }),
    )
    const wrapper = mountPage()
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text().includes('Kirim ulang ke CRM'))!
      .trigger('click')
    await flushPromises()
    expect(api.retrySubmissionCrmSync).toHaveBeenCalledWith('s4')
    expect(wrapper.text()).toContain('Lead dibuat')
    expect(wrapper.text()).toContain('Masuk CRM')
    expect(wrapper.text()).not.toContain('PIC kosong')
  })

  it('menyembunyikan tombol ubah status, retry, dan hapus tanpa izin', async () => {
    api.listSubmissions.mockResolvedValue(
      listOf([sub({ id: 's4', status: 'new', crm_sync_status: 'failed', crm_sync_error: 'x' })]),
    )
    const wrapper = mountPage(['landing.submission.read'])
    await flushPromises()
    expect(wrapper.text()).not.toContain('Kirim ulang ke CRM')
    expect(wrapper.text()).not.toContain('Tandai ditinjau')

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Detail')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain('Hapus kiriman')
  })

  it('memfilter berdasarkan halaman dan mendukung pagination berbasis total nyata', async () => {
    api.listSubmissions.mockResolvedValueOnce(listOf([sub()], 45))
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('Menampilkan 1–20 dari 45 kiriman')

    api.listSubmissions.mockResolvedValueOnce(listOf([sub({ id: 's2' })], 45))
    await wrapper.find('button[aria-label="Halaman berikutnya"]').trigger('click')
    await flushPromises()
    expect(api.listSubmissions).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, per_page: 20 }),
    )

    api.listSubmissions.mockResolvedValueOnce(listOf([]))
    const selects = wrapper.findAll('select')
    // selects[0] = status, selects[1] = halaman
    await selects[1]!.setValue('p2')
    await flushPromises()
    expect(api.listSubmissions).toHaveBeenLastCalledWith(
      expect.objectContaining({ landing_page_id: 'p2', page: 1 }),
    )
    expect(wrapper.text()).toContain('Tidak ada kiriman yang cocok')
  })
})
