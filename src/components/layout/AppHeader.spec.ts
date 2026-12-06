import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/app/dashboard', name: 'dashboard' }),
  useRouter: () => ({ replace: vi.fn() }),
  RouterLink: { props: ['to'], template: '<a><slot /></a>' },
}))

import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import AppHeader from './AppHeader.vue'

describe('AppHeader avatar menu', () => {
  it('tenant dropdown has only personal items', async () => {
    setActivePinia(createPinia())
    useAuthStore().user = { name: 'Budi', email: 'b@x.id', permissions: [] } as never
    useTenantStore().activeTenantId = 'org-123'
    const w = mount(AppHeader, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })
    expect(w.text()).not.toContain('Organization ID')
    const toggle = w.findAll('button').find((b) => b.text().includes('Budi'))!
    await toggle.trigger('click')
    const items = w
      .findAll('a, button')
      .map((n) => n.text())
      .filter((t) =>
        ['Profil saya', 'Akun & keamanan', 'Bantuan', 'Keluar', 'Langganan'].includes(t),
      )
    expect(items).toEqual(['Profil saya', 'Akun & keamanan', 'Bantuan', 'Keluar'])
    expect(w.text()).not.toContain('Langganan')
    expect(w.text()).not.toContain('org-123')
  })
})
