import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const list = vi.hoisted(() => vi.fn())
vi.mock('@/features/platform-features/api/platform-features.api', () => ({
  platformFeaturesApi: { list },
}))

import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import { useAuthStore } from '@/stores/auth.store'
import TenantEntitlementsTab from './TenantEntitlementsTab.vue'

const tenant = {
  organization: { id: 'o1', slug: 'acme' },
  entitlements: { total: 12, active: 9, max_version: 4 },
} as PlatformOrganizationDetail

async function mountTab(
  perms: string[] = ['platform.organization.manage', 'platform.product.feature.read'],
) {
  setActivePinia(createPinia())
  useAuthStore().user = { permissions: perms } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const w = mount(TenantEntitlementsTab, {
    props: { tenant },
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return w
}

describe('TenantEntitlementsTab', () => {
  beforeEach(() => {
    list.mockReset().mockResolvedValue({ data: [], meta: {} })
  })
  afterEach(() => vi.unstubAllEnvs())

  it('shows real summary', async () => {
    vi.stubEnv('VITE_CONSOLE_DUMMY_DATA', '')
    const w = await mountTab()
    expect(w.text()).toContain('9 fitur aktif dari 12')
    expect(w.text()).toContain('Versi entitlement 4')
    expect(w.text()).toContain('Atur override fitur')
  })

  it('flag off shows P-17 and P-02 messages', async () => {
    vi.stubEnv('VITE_CONSOLE_DUMMY_DATA', '')
    const w = await mountTab()
    expect(w.text()).toContain('Menunggu API (P-17).')
    expect(w.text()).toContain('Menunggu API (P-02).')
    expect(w.find('table').exists()).toBe(false)
  })

  it('flag on shows sample tables with badges', async () => {
    vi.stubEnv('VITE_CONSOLE_DUMMY_DATA', 'true')
    const w = await mountTab()
    expect(w.findAll('table')).toHaveLength(2)
    expect(w.find('[title*="P-17"]').exists()).toBe(true)
    expect(w.find('[title*="P-02"]').exists()).toBe(true)
  })

  it('override button hidden without platform.product.feature.read', async () => {
    vi.stubEnv('VITE_CONSOLE_DUMMY_DATA', '')
    const w = await mountTab(['platform.organization.manage'])
    expect(w.text()).not.toContain('Atur override fitur')
    expect(list).not.toHaveBeenCalled()
  })
})
