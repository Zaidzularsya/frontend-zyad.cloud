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
import { useAppStore } from '@/stores/app.store'
import { useCommandPalette as usePalette } from '@/features/platform-console/composables/useCommandPalette'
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

  it('tombol ikon pencarian untuk layar kecil membuka palette dengan target sentuh 44px', async () => {
    const w = mountPlatform({ roles: ['platform_sales'], permissions: [] })
    const btn = w.find('[data-testid="palette-trigger-mobile"]')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('aria-label')).toBe('Cari tenant, pengguna, atau menu')
    expect(btn.classes()).toContain('md:hidden')
    expect(btn.classes()).toContain('size-11')
    await btn.trigger('click')
    expect(usePalette().open.value).toBe(true)
    routeState.path = '/app/dashboard'
  })

  it('tombol ikon pencarian tidak ada di mode /app', () => {
    routeState.path = '/app/dashboard'
    setActivePinia(createPinia())
    useAuthStore().user = { name: 'Budi', email: 'b@x.id', permissions: [] } as never
    const w = mount(AppHeader, {
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })
    expect(w.find('[data-testid="palette-trigger-mobile"]').exists()).toBe(false)
  })
})

describe('AppHeader hamburger dan Escape', () => {
  function mountTenant() {
    routeState.path = '/app/dashboard'
    setActivePinia(createPinia())
    useAuthStore().user = { name: 'Budi', email: 'b@x.id', permissions: [] } as never
    return mount(AppHeader, {
      attachTo: document.body,
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    })
  }

  it('hamburger punya nama aksesibel dan aria-expanded', async () => {
    const w = mountTenant()
    const btn = w.find('[aria-label="Buka menu"]')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('aria-expanded')).toBe('false')
    await btn.trigger('click')
    expect(btn.attributes('aria-expanded')).toBe('true')
    w.unmount()
  })

  it('Escape menutup drawer dan mengembalikan fokus ke hamburger', async () => {
    const w = mountTenant()
    const app = useAppStore()
    app.sidebarOpen = true
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await w.vm.$nextTick()
    expect(app.sidebarOpen).toBe(false)
    expect(document.activeElement).toBe(w.find('[aria-label="Buka menu"]').element)
    w.unmount()
  })

  it('Escape tanpa drawer terbuka tidak memindahkan fokus', async () => {
    const w = mountTenant()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await w.vm.$nextTick()
    expect(document.activeElement).not.toBe(w.find('[aria-label="Buka menu"]').element)
    w.unmount()
  })
})
