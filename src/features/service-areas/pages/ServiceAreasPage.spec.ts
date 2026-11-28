import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

import { useAuthStore } from '@/stores/auth.store'

vi.mock('@/features/service-areas/api/service-areas.api', () => ({
  serviceAreasApi: { get: vi.fn(), replace: vi.fn() },
}))
vi.mock('@/features/service-areas/api/regions.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/service-areas/api/regions.api')>()),
  regionsApi: { children: vi.fn(), search: vi.fn() },
}))

import { regionsApi } from '@/features/service-areas/api/regions.api'
import { serviceAreasApi } from '@/features/service-areas/api/service-areas.api'
import ServiceAreasPage from '@/features/service-areas/pages/ServiceAreasPage.vue'

function region(code: string, name: string) {
  return {
    code,
    parent_code: code.slice(0, 5),
    level: 'district',
    name,
    regency_kind: null,
    regency_name: 'Kabupaten Bekasi',
    province_name: 'Jawa Barat',
  }
}
const cikarang = region('32.16.09', 'Cikarang Utara')
const tambun = region('32.16.01', 'Tambun Selatan')
const setu = region('32.16.02', 'Setu')

function view(items = [cikarang, tambun, setu], limit: number | null = 10, used = items.length) {
  return { items, used, limit, over_limit: limit !== null && used > limit }
}

const pinia = createPinia()
async function mountPage(canManage = true) {
  setActivePinia(pinia)
  useAuthStore().user = { permissions: canManage ? ['service_area.manage'] : [] } as never
  const wrapper = mount(ServiceAreasPage, {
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
  return wrapper
}

describe('ServiceAreasPage', () => {
  beforeEach(() => {
    vi.mocked(serviceAreasApi.get)
      .mockReset()
      .mockResolvedValue(view() as never)
    vi.mocked(serviceAreasApi.replace)
      .mockReset()
      .mockResolvedValue(view() as never)
    vi.mocked(regionsApi.children).mockReset().mockResolvedValue([])
    vi.mocked(regionsApi.search).mockReset().mockResolvedValue([])
  })

  it('menampilkan daftar kecamatan dan indikator 3/10', async () => {
    const w = await mountPage()
    expect(w.text()).toContain('Cikarang Utara — Kabupaten Bekasi, Jawa Barat')
    expect(w.text()).toContain('Setu — Kabupaten Bekasi, Jawa Barat')
    expect(w.get('[data-testid="usage"]').text()).toContain('3/10')
  })

  it('menambah via picker lalu Simpan memanggil PUT dengan kode lengkap', async () => {
    const baru = region('32.16.10', 'Cibitung')
    vi.mocked(regionsApi.search).mockResolvedValue([baru] as never)
    const w = await mountPage()
    expect(w.get('button[data-testid="save"]').attributes('disabled')).toBeDefined()
    await w.get('button[data-testid="add-region"]').trigger('click')
    await w.get('input[name="region_search"]').setValue('cib')
    await new Promise((r) => setTimeout(r, 350))
    await flushPromises()
    await w.get('button[data-testid="pick-region-32.16.10"]').trigger('click')
    expect(w.get('[data-testid="usage"]').text()).toContain('4/10')
    await w.get('button[data-testid="save"]').trigger('click')
    await flushPromises()
    expect(serviceAreasApi.replace).toHaveBeenCalledWith([
      '32.16.09',
      '32.16.01',
      '32.16.02',
      '32.16.10',
    ])
  })

  it('menonaktifkan tombol tambah saat used >= limit, tetapi hapus + simpan tetap bisa', async () => {
    vi.mocked(serviceAreasApi.get).mockResolvedValue(view([cikarang, tambun, setu], 3) as never)
    const w = await mountPage()
    expect(w.get('button[data-testid="add-region"]').attributes('disabled')).toBeDefined()
    await w.get('button[data-testid="remove-region-32.16.02"]').trigger('click')
    expect(w.get('button[data-testid="add-region"]').attributes('disabled')).toBeUndefined()
    await w.get('button[data-testid="save"]').trigger('click')
    await flushPromises()
    expect(serviceAreasApi.replace).toHaveBeenCalledWith(['32.16.09', '32.16.01'])
  })

  it('over-limit menampilkan pesan batas dan tetap mengizinkan pengurangan', async () => {
    const items = [cikarang, tambun, setu, region('32.16.03', 'A'), region('32.16.04', 'B')]
    vi.mocked(serviceAreasApi.get).mockResolvedValue(view(items, 3) as never)
    const w = await mountPage()
    expect(w.text()).toContain(
      'Batas Area Layanan Anda 3 kecamatan. Hapus beberapa kecamatan atau hubungi admin platform.',
    )
    expect(w.get('button[data-testid="add-region"]').attributes('disabled')).toBeDefined()
    await w.get('button[data-testid="remove-region-32.16.04"]').trigger('click')
    expect(w.get('button[data-testid="save"]').attributes('disabled')).toBeUndefined()
  })

  it('read-only tanpa izin service_area.manage', async () => {
    const w = await mountPage(false)
    expect(w.text()).toContain('Cikarang Utara')
    expect(w.find('button[data-testid="add-region"]').exists()).toBe(false)
    expect(w.find('button[data-testid="save"]').exists()).toBe(false)
    expect(w.find('button[data-testid="remove-region-32.16.09"]').exists()).toBe(false)
  })

  it('menampilkan pesan di atas saat SERVICE_AREA_LIMIT_EXCEEDED', async () => {
    vi.mocked(serviceAreasApi.get).mockResolvedValue(view([cikarang], 2) as never)
    vi.mocked(serviceAreasApi.replace).mockRejectedValue({
      isAxiosError: true,
      response: { status: 422, data: { code: 'SERVICE_AREA_LIMIT_EXCEEDED', data: { limit: 2 } } },
    })
    const w = await mountPage()
    await w.get('button[data-testid="remove-region-32.16.09"]').trigger('click')
    await w.get('button[data-testid="save"]').trigger('click')
    await flushPromises()
    const alert = w.get('[role="alert"]')
    expect(alert.text()).toContain('Batas Area Layanan Anda 2 kecamatan.')
  })

  it('GET 403 FEATURE_NOT_ENABLED menampilkan pesan fitur belum aktif tanpa tombol muat ulang', async () => {
    vi.mocked(serviceAreasApi.get).mockRejectedValue({
      isAxiosError: true,
      response: { status: 403, data: { code: 'FEATURE_NOT_ENABLED' } },
    })
    const w = await mountPage()
    expect(w.get('[role="alert"]').text()).toContain(
      'Fitur Area Layanan belum aktif untuk organisasi Anda. Hubungi admin platform.',
    )
    expect(w.text()).not.toContain('Muat ulang')
  })

  it('GET gagal karena hal lain tetap menampilkan pesan umum dengan tombol muat ulang', async () => {
    vi.mocked(serviceAreasApi.get).mockRejectedValue({
      isAxiosError: true,
      response: { status: 500, data: { code: 'INTERNAL_ERROR' } },
    })
    const w = await mountPage()
    expect(w.get('[role="alert"]').text()).toContain('Area Layanan gagal dimuat.')
    expect(w.text()).toContain('Muat ulang')
  })

  it('PUT 429 menampilkan pesan terlalu sering menyimpan', async () => {
    vi.mocked(serviceAreasApi.replace).mockRejectedValue({
      isAxiosError: true,
      response: { status: 429, data: { code: 'RATE_LIMITED' } },
    })
    const w = await mountPage()
    await w.get('button[data-testid="remove-region-32.16.09"]').trigger('click')
    await w.get('button[data-testid="save"]').trigger('click')
    await flushPromises()
    expect(w.get('[role="alert"]').text()).toContain(
      'Terlalu sering menyimpan. Coba lagi beberapa saat lagi.',
    )
  })
})
