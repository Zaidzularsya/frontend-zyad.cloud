import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({
  organizations: vi.fn(),
  users: vi.fn(),
}))

vi.mock('@/features/platform/api/organizations.api', () => ({
  platformOrganizationsApi: { list: api.organizations },
}))
vi.mock('@/features/users/api/users.api', () => ({ usersApi: { list: api.users } }))

import { useAuthStore } from '@/stores/auth.store'
import PlatformDashboardPage from './PlatformDashboardPage.vue'

async function render(roles: string[], permissions: string[]) {
  setActivePinia(createPinia())
  useAuthStore().user = { id: 'u', name: 'A', email: 'a@x.id', roles, permissions } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const w = mount(PlatformDashboardPage, {
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return w
}

describe('PlatformDashboardPage per peran', () => {
  beforeEach(() => {
    api.organizations.mockReset().mockResolvedValue({ data: [], meta: { total: 12 } })
    api.users.mockReset().mockResolvedValue({ data: [], meta: { total: 34 } })
  })

  it('deskripsi netral, bukan teks khusus Super Admin', async () => {
    const w = await render(['super_admin'], ['platform.organization.read', 'user.read'])
    expect(w.text()).toContain('Ringkasan console sesuai peran Anda.')
    expect(w.text()).toContain('Beranda')
    expect(w.text()).not.toContain('Platform Overview')
    expect(w.text()).not.toContain('Total Platform User')
    expect(w.text()).not.toContain('Super Admin dashboard')
  })

  it('Sales: tidak memanggil API tanpa izin, tanpa kartu gagal, dan menampilkan arahan ke menu', async () => {
    const w = await render(['platform_sales'], ['platform.console.access', 'lead.read'])
    expect(api.organizations).not.toHaveBeenCalled()
    expect(api.users).not.toHaveBeenCalled()
    expect(w.text()).not.toContain('Gagal memuat')
    expect(w.text()).not.toContain('Total tenant')
    expect(w.text()).toContain('menu di samping')
  })

  it('Support: kartu tenant dan pengguna tampil', async () => {
    const w = await render(
      ['platform_support'],
      ['platform.console.access', 'platform.organization.read', 'user.read'],
    )
    expect(w.text()).toContain('Total tenant')
    expect(w.text()).toContain('12')
    expect(w.text()).toContain('34')
    expect(w.text()).toContain('Total pengguna')
    expect(w.text()).not.toContain('menu di samping')
  })

  it('Finance: tanpa kartu (pendapatan hadir di Fase 3) dan tanpa memanggil API tenant/pengguna', async () => {
    const w = await render(['platform_finance'], ['platform.console.access', 'invoice.read'])
    expect(api.organizations).not.toHaveBeenCalled()
    expect(api.users).not.toHaveBeenCalled()
    expect(w.text()).not.toContain('Total tenant')
    expect(w.text()).not.toContain('Platform Revenue')
    expect(w.text()).toContain('menu di samping')
  })

  it('Marketing: tanpa kartu, arahan ke menu', async () => {
    const w = await render(['platform_marketing'], ['platform.console.access', 'landing.page.read'])
    expect(w.text()).not.toContain('Platform Revenue')
    expect(w.text()).toContain('menu di samping')
  })
})
