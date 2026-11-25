import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const subscription = vi.hoisted(() => vi.fn())

vi.mock('@/features/customer/api/self-serve.api', () => ({
  selfServeApi: { subscription, bills: vi.fn() },
}))

import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import OrganizationMenu from './OrganizationMenu.vue'

function mountMenu(permissions: string[]) {
  setActivePinia(createPinia())
  const auth = useAuthStore()
  auth.user = { name: 'Budi', email: 'b@x.id', permissions } as never
  const tenant = useTenantStore()
  tenant.activeTenantId = 'org-123'
  tenant.tenants = [{ id: 'org-123', name: 'Acme' }] as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return mount(OrganizationMenu, {
    global: {
      plugins: [[VueQueryPlugin, { queryClient: client }]],
      stubs: { RouterLink: { template: '<a><slot /></a>' } },
    },
  })
}

describe('OrganizationMenu', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    subscription.mockResolvedValue({ product: { name: 'Pro' } })
  })

  it('renders nothing without organization.billing.read', async () => {
    const w = mountMenu(['user.read'])
    await flushPromises()
    expect(w.html()).toBe('<!--v-if-->')
  })

  it('owner sees three items and the organization id', async () => {
    const w = mountMenu(['organization.billing.read', 'settlement.read'])
    await flushPromises()
    expect(w.text()).toContain('Acme')
    expect(w.text()).toContain('Paket Pro')
    await w.get('button[aria-haspopup="menu"]').trigger('click')
    const text = w.text()
    expect(text).toContain('Organization ID')
    expect(text).toContain('org-123')
    expect(text).toContain('Langganan & pemakaian')
    expect(text).toContain('Tagihan')
    expect(text).toContain('Saldo & rekening')
  })

  it('admin without settlement.read does not see Saldo & rekening', async () => {
    const w = mountMenu(['organization.billing.read'])
    await flushPromises()
    await w.get('button[aria-haspopup="menu"]').trigger('click')
    expect(w.text()).toContain('Tagihan')
    expect(w.text()).not.toContain('Saldo & rekening')
  })

  it('leaves the plan subtitle empty when the query fails', async () => {
    subscription.mockRejectedValue(new Error('boom'))
    const w = mountMenu(['organization.billing.read'])
    await flushPromises()
    expect(w.text()).not.toContain('Paket')
  })
})
