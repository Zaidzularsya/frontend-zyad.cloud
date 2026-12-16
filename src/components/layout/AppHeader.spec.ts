import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const routeState = vi.hoisted(() => ({ path: '/app/dashboard', name: 'dashboard' }))
vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ replace: vi.fn() }),
  RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' },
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

describe('AppHeader mode platform', () => {
  function mountPlatform(user: Record<string, unknown>) {
    routeState.path = '/platform/dashboard'
    setActivePinia(createPinia())
    useAuthStore().user = { name: 'Sari', email: 's@x.id', ...user } as never
    return mount(AppHeader, {
      global: {
        plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]],
        stubs: {
          RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' },
        },
      },
    })
  }

  it('menampilkan tombol palette, label peran, dan bukan input CRM', () => {
    const w = mountPlatform({ roles: ['platform_sales'], permissions: [] })
    expect(w.text()).toContain('Cari tenant, pengguna, atau menu')
    expect(w.find('input[type="search"]').exists()).toBe(false)
    expect(w.text()).toContain('Sales')
    expect(w.text()).not.toContain('Platform Admin Mode')
    routeState.path = '/app/dashboard'
  })

  it('menu profil memuat Akun Email saya hanya bila punya email.read', async () => {
    let w = mountPlatform({ roles: ['platform_sales'], permissions: ['email.read'] })
    await w
      .findAll('button')
      .find((b) => b.text().includes('Sari'))!
      .trigger('click')
    const link = w.findAll('a').find((a) => a.text() === 'Akun Email saya')!
    expect(JSON.parse(link.attributes('data-to')!)).toEqual({ name: 'platform-email-accounts' })

    w = mountPlatform({ roles: ['platform_sales'], permissions: [] })
    await w
      .findAll('button')
      .find((b) => b.text().includes('Sari'))!
      .trigger('click')
    expect(w.text()).not.toContain('Akun Email saya')
    routeState.path = '/app/dashboard'
  })

  it('mode /app tidak menampilkan tombol palette', () => {
    routeState.path = '/app/dashboard'
    setActivePinia(createPinia())
    useAuthStore().user = { name: 'Budi', email: 'b@x.id', permissions: [] } as never
    const w = mount(AppHeader, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })
    expect(w.text()).not.toContain('Cari tenant, pengguna, atau menu')
    expect(w.find('input[type="search"]').exists()).toBe(true)
  })
})
