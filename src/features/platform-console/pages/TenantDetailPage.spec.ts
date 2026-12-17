import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'

const get = vi.hoisted(() => vi.fn())
const serviceAreas = vi.hoisted(() => vi.fn())
const getUsage = vi.hoisted(() => vi.fn())
vi.mock('@/features/platform/api/organizations.api', () => ({
  platformOrganizationsApi: { get, serviceAreas },
}))
vi.mock('@/features/platform/api/storageQuota.api', () => ({
  storageQuotaApi: { getUsage, setQuota: vi.fn() },
}))

import { useAuthStore } from '@/stores/auth.store'
import TenantDetailPage from './TenantDetailPage.vue'

function detail(over: Record<string, unknown> = {}) {
  return {
    organization: {
      id: 'o1',
      type: 'customer',
      slug: 'acme',
      name: 'Acme Net',
      status: 'active',
      timezone: 'Asia/Jakarta',
      locale: 'id-ID',
      data_placement: 'shared',
      created_at: '2026-11-01T00:00:00Z',
      updated_at: '2026-11-02T00:00:00Z',
      ...over,
    },
    placement: { type: 'shared', supported: true, status: 'ok' },
    domains: { total: 0, active: 0, pending: 0, failed: 0, ssl_failed: 0, primary_active: 0 },
    entitlements: { total: 0, active: 0, max_version: 0 },
    health: { status: 'ok', issues: [] },
  }
}

const ALL = [
  'platform.organization.read',
  'platform.organization.manage',
  'platform.organization.impersonate',
  'audit.read',
]
const SUPPORT = ['platform.organization.read', 'platform.organization.impersonate', 'audit.read']

let wrapper: VueWrapper | null = null
let router: Router

async function mountPage(permissions: string[], url = '/platform/tenants/o1') {
  setActivePinia(createPinia())
  useAuthStore().user = { name: 'Budi', email: 'b@x.id', permissions } as never
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/platform/tenants', name: 'platform-tenants', component: { template: '<i />' } },
      {
        path: '/platform/tenants/:id',
        name: 'platform-tenant-detail',
        component: TenantDetailPage,
      },
    ],
  })
  await router.push(url)
  await router.isReady()
  const replaceSpy = vi.spyOn(router, 'replace')
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(TenantDetailPage, {
    attachTo: document.body,
    global: {
      plugins: [router, [VueQueryPlugin, { queryClient: client }]],
      stubs: { RouterLink: false },
    },
  })
  await flushPromises()
  return { w: wrapper, replaceSpy }
}

const tabLabels = (w: VueWrapper) => w.findAll('[role="tab"]').map((t) => t.text())

describe('TenantDetailPage', () => {
  beforeEach(() => {
    get.mockReset().mockResolvedValue(detail())
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('renders header with name, slug, status badge and type', async () => {
    get.mockResolvedValue(detail({ type: 'platform' }))
    const { w } = await mountPage(ALL)
    expect(w.get('h1').text()).toBe('Acme Net')
    expect(w.text()).toContain('acme')
    expect(w.text()).toContain('Aktif')
    expect(w.text()).toContain('Org platform')
    expect(get).toHaveBeenCalledWith('o1')
  })

  it('super admin sees all 7 tabs in order', async () => {
    const { w } = await mountPage(ALL)
    expect(tabLabels(w)).toEqual([
      'Ringkasan',
      'Langganan & Fitur',
      'Pengguna',
      'Domain',
      'Storage',
      'Area Layanan',
      'Aktivitas',
    ])
  })

  it('support permissions show only ringkasan, pengguna, domain, aktivitas', async () => {
    const { w } = await mountPage(SUPPORT)
    expect(tabLabels(w)).toEqual(['Ringkasan', 'Pengguna', 'Domain', 'Aktivitas'])
  })

  it('unknown ?tab falls back to ringkasan and replaces the URL', async () => {
    const { w, replaceSpy } = await mountPage(ALL, '/platform/tenants/o1?tab=zzz')
    expect(w.get('[role="tab"][aria-selected="true"]').text()).toBe('Ringkasan')
    expect(replaceSpy).toHaveBeenCalledWith({ query: { tab: 'ringkasan' } })
  })

  it('?tab=storage without manage falls back to ringkasan', async () => {
    const { w } = await mountPage(SUPPORT, '/platform/tenants/o1?tab=storage')
    expect(w.get('[role="tab"][aria-selected="true"]').text()).toBe('Ringkasan')
  })

  it('support mount never calls storage-usage or service-areas', async () => {
    await mountPage(SUPPORT, '/platform/tenants/o1?tab=storage')
    await mountPage(SUPPORT, '/platform/tenants/o1?tab=area')
    expect(getUsage).not.toHaveBeenCalled()
    expect(serviceAreas).not.toHaveBeenCalled()
  })

  it('selecting a tab writes ?tab= with replace', async () => {
    const { w, replaceSpy } = await mountPage(ALL, '/platform/tenants/o1?foo=1')
    await w.findAll('[role="tab"]')[3]!.trigger('click')
    await flushPromises()
    expect(replaceSpy).toHaveBeenCalledWith({ query: { foo: '1', tab: 'domain' } })
    expect(w.get('[role="tab"][aria-selected="true"]').text()).toBe('Domain')
    expect(w.get('[role="tabpanel"]').text()).toContain('Domain')
  })

  it('a RouterLink changing ?tab switches the panel', async () => {
    get.mockResolvedValue({
      ...detail(),
      domains: { total: 1, active: 1, pending: 0, failed: 0, ssl_failed: 0, primary_active: 1 },
    })
    const { w } = await mountPage(ALL)
    const link = w.findAll('a').find((a) => a.attributes('href')?.includes('tab=domain'))!
    await link.trigger('click')
    await flushPromises()
    expect(w.get('[role="tab"][aria-selected="true"]').text()).toBe('Domain')
  })

  it('404 shows "Tenant tidak ditemukan" with link back', async () => {
    get.mockRejectedValue({ response: { status: 404 } })
    const { w } = await mountPage(ALL)
    expect(w.text()).toContain('Tenant tidak ditemukan')
    const link = w.get('a')
    expect(link.text()).toBe('Kembali ke daftar tenant')
    expect(link.attributes('href')).toBe('/platform/tenants')
  })

  it('error shows retry', async () => {
    get.mockRejectedValueOnce({ response: { status: 500 } })
    const { w } = await mountPage(ALL)
    expect(w.text()).toContain('Gagal memuat detail tenant.')
    get.mockResolvedValue(detail())
    await w.get('button').trigger('click')
    await flushPromises()
    expect(get).toHaveBeenCalledTimes(2)
    expect(w.get('h1').text()).toBe('Acme Net')
  })

  it('loading shows role=status', async () => {
    get.mockReturnValue(new Promise(() => {}))
    const { w } = await mountPage(ALL)
    expect(w.get('[role="status"]').text()).toContain('Memuat')
  })
})
