import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'

vi.mock('@/features/service-areas/api/service-areas.api', () => ({
  serviceAreasApi: { get: vi.fn(), replace: vi.fn() },
}))

import { serviceAreasApi } from '@/features/service-areas/api/service-areas.api'
import ServiceAreaPrompt from '@/features/service-areas/components/ServiceAreaPrompt.vue'

const get = vi.mocked(serviceAreasApi.get)
const view = (items: never[]) => ({ items, used: items.length, limit: 10, over_limit: false })

async function mountPrompt(opts: { canManage?: boolean; platform?: boolean } = {}) {
  const { canManage = true, platform = false } = opts
  const pinia = createPinia()
  setActivePinia(pinia)
  useAuthStore().user = { permissions: canManage ? ['service_area.manage'] : [] } as never
  const tenant = useTenantStore()
  tenant.tenants = [{ id: 't1', organizationType: platform ? 'platform' : 'tenant' } as never]
  tenant.activeTenantId = 't1'
  const wrapper = mount(ServiceAreaPrompt, {
    global: {
      plugins: [
        pinia,
        [
          VueQueryPlugin,
          { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
        ],
      ],
      stubs: {
        RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' },
      },
    },
  })
  await flushPromises()
  return wrapper
}

describe('ServiceAreaPrompt', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
  })

  it('tampil saat belum ada area dan user punya izin', async () => {
    get.mockResolvedValue(view([]))
    const w = await mountPrompt()
    expect(w.text()).toContain(
      'Tentukan wilayah layanan agar bisnis Anda tampil di feed warga sekitar.',
    )
    expect(w.find('a').attributes('data-to')).toContain('service-areas')
    expect(w.text()).toContain('Atur Area Layanan')
  })

  it('tidak tampil bila sudah ada area', async () => {
    get.mockResolvedValue(view([{ code: '32.16.01' }] as never[]))
    expect((await mountPrompt()).find('[data-test="service-area-prompt"]').exists()).toBe(false)
  })

  it('tanpa izin: tidak tampil dan tidak memanggil API', async () => {
    get.mockResolvedValue(view([]))
    const w = await mountPrompt({ canManage: false })
    expect(w.find('[data-test="service-area-prompt"]').exists()).toBe(false)
    expect(get).not.toHaveBeenCalled()
  })

  it('tenant platform: tidak tampil dan tidak memanggil API', async () => {
    get.mockResolvedValue(view([]))
    const w = await mountPrompt({ platform: true })
    expect(w.find('[data-test="service-area-prompt"]').exists()).toBe(false)
    expect(get).not.toHaveBeenCalled()
  })

  it('tombol tutup menyembunyikan dan mengingat di sessionStorage', async () => {
    get.mockResolvedValue(view([]))
    const w = await mountPrompt()
    await w.find('button[aria-label="Tutup"]').trigger('click')
    expect(w.find('[data-test="service-area-prompt"]').exists()).toBe(false)
    expect((await mountPrompt()).find('[data-test="service-area-prompt"]').exists()).toBe(false)
  })

  it('tetap aman bila sessionStorage melempar', async () => {
    get.mockResolvedValue(view([]))
    const spy = vi.spyOn(window.sessionStorage, 'getItem').mockImplementation(() => {
      throw new Error('denied')
    })
    const set = vi.spyOn(window.sessionStorage, 'setItem').mockImplementation(() => {
      throw new Error('denied')
    })
    const w = await mountPrompt()
    expect(w.find('[data-test="service-area-prompt"]').exists()).toBe(true)
    await w.find('button[aria-label="Tutup"]').trigger('click')
    expect(w.find('[data-test="service-area-prompt"]').exists()).toBe(false)
    spy.mockRestore()
    set.mockRestore()
  })
})
