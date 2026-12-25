import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const routeState = vi.hoisted(() => ({ path: '/app/dashboard', name: 'dashboard' }))
vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' },
}))
vi.mock('@/features/entitlements/api/entitlements.api', () => ({
  entitlementsApi: { summary: vi.fn().mockResolvedValue([]) },
}))

import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import { useAppStore } from '@/stores/app.store'
import { useCommandPalette as usePalette } from '@/features/platform-console/composables/useCommandPalette'
import AppHeader from './AppHeader.vue'

function mountTenantHeader(options: { attachTo?: HTMLElement; tenantId?: string } = {}) {
  routeState.path = '/app/dashboard'
  setActivePinia(createPinia())
  useAuthStore().user = { name: 'Budi', email: 'b@x.id', permissions: [] } as never
  if (options.tenantId) useTenantStore().activeTenantId = options.tenantId
  return mount(AppHeader, {
    attachTo: options.attachTo,
    global: {
      plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]],
      stubs: { RouterLink: { template: '<a><slot /></a>' } },
    },
  })
}

describe('AppHeader avatar menu', () => {
  it('tenant dropdown has only personal items', async () => {
    const w = mountTenantHeader({ tenantId: 'org-123' })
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

describe('AppHeader mode platform dan tenant', () => {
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

  it('mode /app menampilkan tombol Command Palette tenant dan bukan input mati', async () => {
    usePalette().hide()
    const w = mountTenantHeader()
    expect(w.text()).toContain('Cari menu, kontak, deal, invoice...')
    expect(w.find('input[type="search"]').exists()).toBe(false)
    const btn = w.find('[data-testid="palette-trigger-mobile"]')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('aria-label')).toBe('Cari menu, kontak, deal, invoice...')
    expect(btn.classes()).toContain('md:hidden')
    expect(btn.classes()).toContain('size-11')
    await btn.trigger('click')
    expect(usePalette().open.value).toBe(true)
    usePalette().hide()
  })

  it('tombol ikon pencarian untuk layar kecil membuka palette platform dengan target sentuh 44px', async () => {
    usePalette().hide()
    const w = mountPlatform({ roles: ['platform_sales'], permissions: [] })
    const btn = w.find('[data-testid="palette-trigger-mobile"]')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('aria-label')).toBe('Cari tenant, pengguna, atau menu')
    expect(btn.classes()).toContain('md:hidden')
    expect(btn.classes()).toContain('size-11')
    await btn.trigger('click')
    expect(usePalette().open.value).toBe(true)
    usePalette().hide()
    routeState.path = '/app/dashboard'
  })
})

describe('AppHeader hamburger dan Escape', () => {
  it('hamburger punya nama aksesibel dan aria-expanded', async () => {
    const w = mountTenantHeader({ attachTo: document.body })
    const btn = w.find('[aria-label="Buka menu"]')
    expect(btn.exists()).toBe(true)
    expect(btn.attributes('aria-expanded')).toBe('false')
    await btn.trigger('click')
    expect(btn.attributes('aria-expanded')).toBe('true')
    w.unmount()
  })

  it('Escape menutup drawer dan mengembalikan fokus ke hamburger', async () => {
    const w = mountTenantHeader({ attachTo: document.body })
    const app = useAppStore()
    app.sidebarOpen = true
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await w.vm.$nextTick()
    expect(app.sidebarOpen).toBe(false)
    expect(document.activeElement).toBe(w.find('[aria-label="Buka menu"]').element)
    w.unmount()
  })

  it('Escape tanpa drawer terbuka tidak memindahkan fokus', async () => {
    const w = mountTenantHeader({ attachTo: document.body })
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await w.vm.$nextTick()
    expect(document.activeElement).not.toBe(w.find('[aria-label="Buka menu"]').element)
    w.unmount()
  })
})
