import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const serviceAreas = vi.hoisted(() => vi.fn())
vi.mock('@/features/platform/api/organizations.api', () => ({
  platformOrganizationsApi: { serviceAreas },
}))

import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import { useAuthStore } from '@/stores/auth.store'
import TenantServiceAreasTab from './TenantServiceAreasTab.vue'

const tenant = { organization: { id: 'o1', slug: 'acme' } } as PlatformOrganizationDetail
const region = {
  code: '32.16.01',
  parent_code: '32.16',
  level: 'district',
  name: 'Cikarang Utara',
  regency_kind: 'kabupaten',
  regency_name: 'Kabupaten Bekasi',
  province_name: 'Jawa Barat',
}

async function mountTab() {
  setActivePinia(createPinia())
  useAuthStore().user = { permissions: ['platform.organization.manage'] } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const w = mount(TenantServiceAreasTab, {
    props: { tenant },
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return w
}

describe('TenantServiceAreasTab', () => {
  beforeEach(() => serviceAreas.mockReset())

  it('lists regions with used/limit', async () => {
    serviceAreas.mockResolvedValue({ items: [region], used: 1, limit: 5, over_limit: false })
    const w = await mountTab()
    expect(serviceAreas).toHaveBeenCalledWith('o1')
    expect(w.text()).toContain('Cikarang Utara')
    expect(w.text()).toContain('32.16.01')
    expect(w.text()).toContain('Kabupaten Bekasi, Jawa Barat')
    expect(w.get('[data-testid="area-usage"]').text()).toBe('1 dari 5')
    expect(w.text()).not.toContain('Melebihi kuota')
  })

  it('null limit shows "Tanpa batas"', async () => {
    serviceAreas.mockResolvedValue({ items: [region], used: 1, limit: null, over_limit: false })
    const w = await mountTab()
    expect(w.get('[data-testid="area-usage"]').text()).toBe('1 dari Tanpa batas')
  })

  it('over_limit shows warning badge', async () => {
    serviceAreas.mockResolvedValue({ items: [region], used: 3, limit: 1, over_limit: true })
    const w = await mountTab()
    expect(w.text()).toContain('Melebihi kuota')
  })

  it('empty state', async () => {
    serviceAreas.mockResolvedValue({ items: [], used: 0, limit: 5, over_limit: false })
    const w = await mountTab()
    expect(w.text()).toContain('Tenant ini belum memilih area layanan.')
  })
})
