import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { reactive } from 'vue'

const list = vi.hoisted(() => vi.fn())
const replace = vi.hoisted(() => vi.fn())
const routeRef = vi.hoisted(() => ({
  current: { query: {} } as { query: Record<string, unknown> },
}))

vi.mock('@/features/platform/api/organizations.api', () => ({
  platformOrganizationsApi: { list },
}))
vi.mock('vue-router', () => ({
  useRoute: () => routeRef.current,
  useRouter: () => ({ replace }),
}))

import TenantsPage from './TenantsPage.vue'

const ORGS = [
  {
    id: 'o1',
    name: 'Acme Net',
    slug: 'acme',
    type: 'customer',
    status: 'active',
    created_at: '2026-12-01T03:00:00Z',
  },
  {
    id: 'o2',
    name: 'Zyad Technovation',
    slug: 'platform-organization',
    type: 'platform',
    status: 'active',
    created_at: '2026-11-01T03:00:00Z',
  },
]

let wrapper: VueWrapper | null = null
let reactiveRoute: { query: Record<string, unknown> }

function mountPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(TenantsPage, {
    attachTo: document.body,
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  return wrapper
}

describe('TenantsPage', () => {
  beforeEach(() => {
    reactiveRoute = reactive({ query: {} as Record<string, unknown> })
    routeRef.current = reactiveRoute
    replace.mockReset()
    list.mockReset().mockResolvedValue({ data: ORGS, meta: { page: 1, per_page: 20, total: 2 } })
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    vi.useRealTimers()
  })

  it('merender organisasi dan memberi label Org platform', async () => {
    const w = mountPage()
    await flushPromises()
    const table = w.get('[data-testid="tenants-table"]')
    expect(table.text()).toContain('Acme Net')
    expect(table.text()).toContain('acme')
    expect(table.text()).toContain('Zyad Technovation')
    expect(table.text()).toContain('Org platform')
    expect(table.text()).toContain('Aktif')
    expect(w.find('a').exists()).toBe(false)
    expect(w.find('tbody tr[role="link"], tbody tr[tabindex]').exists()).toBe(false)
  })

  it('merender daftar kartu untuk layar < 768px', async () => {
    const w = mountPage()
    await flushPromises()
    const cards = w.get('[data-testid="tenants-cards"]')
    expect(cards.classes()).toContain('md:hidden')
    expect(w.get('[data-testid="tenants-table"]').classes()).toContain('hidden')
    expect(cards.text()).toContain('Acme Net')
  })

  it('memanggil API dengan search setelah debounce dan menyinkronkan query', async () => {
    const w = mountPage()
    await flushPromises()
    vi.useFakeTimers()
    await w.get('input[type="search"]').setValue('acme')
    expect(list).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(400)
    vi.useRealTimers()
    await flushPromises()
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'acme', page: 1 }))
    expect(replace).toHaveBeenCalledWith({ query: { search: 'acme' } })
  })

  it('memakai query search dari route sebagai nilai awal dan mengikuti perubahannya', async () => {
    reactiveRoute.query = { search: 'Acme' }
    const w = mountPage()
    await flushPromises()
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ search: 'Acme' }))
    expect((w.get('input[type="search"]').element as HTMLInputElement).value).toBe('Acme')

    reactiveRoute.query = { search: 'Beta' }
    await flushPromises()
    expect((w.get('input[type="search"]').element as HTMLInputElement).value).toBe('Beta')
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'Beta' }))
  })

  it('tidak menimpa ketikan yang masuk saat router.replace masih berjalan', async () => {
    let resolveReplace: () => void = () => {}
    replace.mockImplementation(
      (to: { query: Record<string, unknown> }) =>
        new Promise<void>((resolve) => {
          resolveReplace = () => {
            reactiveRoute.query = to.query
            resolve()
          }
        }),
    )
    const w = mountPage()
    await flushPromises()
    vi.useFakeTimers()
    const el = w.get('input[type="search"]')
    await el.setValue('a')
    await vi.advanceTimersByTimeAsync(400)
    await el.setValue('ab')
    resolveReplace()
    await flushPromises()
    expect((el.element as HTMLInputElement).value).toBe('ab')
    await vi.advanceTimersByTimeAsync(400)
    expect(replace).toHaveBeenLastCalledWith({ query: { search: 'ab' } })
  })

  it('membatalkan debounce saat unmount sehingga tidak memanggil replace', async () => {
    const w = mountPage()
    await flushPromises()
    vi.useFakeTimers()
    await w.get('input[type="search"]').setValue('acme')
    w.unmount()
    wrapper = null
    await vi.advanceTimersByTimeAsync(400)
    expect(replace).not.toHaveBeenCalled()
  })

  it('mempertahankan param query lain saat menulis search', async () => {
    reactiveRoute.query = { foo: 'bar' }
    const w = mountPage()
    await flushPromises()
    vi.useFakeTimers()
    await w.get('input[type="search"]').setValue('acme')
    await vi.advanceTimersByTimeAsync(400)
    expect(replace).toHaveBeenLastCalledWith({ query: { foo: 'bar', search: 'acme' } })
  })

  it('perubahan dari route tidak memicu debounce atau replace', async () => {
    const w = mountPage()
    await flushPromises()
    vi.useFakeTimers()
    reactiveRoute.query = { search: 'Beta' }
    await flushPromises()
    await vi.advanceTimersByTimeAsync(400)
    expect(replace).not.toHaveBeenCalled()
    expect((w.get('input[type="search"]').element as HTMLInputElement).value).toBe('Beta')
  })

  it('menampilkan state kosong', async () => {
    list.mockResolvedValue({ data: [], meta: { page: 1, per_page: 20, total: 0 } })
    const w = mountPage()
    await flushPromises()
    expect(w.text()).toContain('Belum ada tenant yang cocok dengan pencarian')
  })

  it('menampilkan error dengan tombol Coba lagi', async () => {
    list.mockRejectedValueOnce(new Error('boom'))
    const w = mountPage()
    await flushPromises()
    const retry = w.findAll('button').find((b) => b.text() === 'Coba lagi')
    expect(retry).toBeTruthy()
    await retry!.trigger('click')
    await flushPromises()
    expect(list).toHaveBeenCalledTimes(2)
    expect(w.text()).toContain('Acme Net')
  })
})
