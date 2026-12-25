import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RouteLocationNormalized } from 'vue-router'

const state = vi.hoisted(() => ({
  user: null as unknown,
  hasTenant: false,
  tenants: [] as Array<{ id: string; organizationType?: string }>,
  activeTenantId: null as string | null,
  select: null as unknown as (id: string) => Promise<void>,
}))

vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ user: state.user }) }))
vi.mock('@/stores/tenant.store', () => ({
  useTenantStore: () => ({
    hasTenant: state.hasTenant,
    tenants: state.tenants,
    activeTenantId: state.activeTenantId,
    isPlatformOrganization:
      state.tenants.find((tenant) => tenant.id === state.activeTenantId)?.organizationType ===
      'platform',
    select: state.select,
  }),
}))

import { tenantGuard } from './tenant.guard'

function run(meta: Record<string, unknown>) {
  const to = { meta, fullPath: '/x' } as unknown as RouteLocationNormalized
  return (tenantGuard as (to: RouteLocationNormalized, from: RouteLocationNormalized) => unknown)(
    to,
    to,
  )
}

describe('tenantGuard', () => {
  beforeEach(() => {
    state.user = null
    state.hasTenant = false
    state.tenants = [{ id: 'platform-org', organizationType: 'platform' }]
    state.activeTenantId = 'platform-org'
    state.select = vi.fn(async (id: string) => {
      state.activeTenantId = id
    })
  })

  it('meloloskan pemegang platform.console.access tanpa role super_admin ke route requiresPlatform', async () => {
    state.user = { roles: ['platform_sales'], permissions: ['platform.console.access'] }
    expect(await run({ requiresPlatform: true })).toBeUndefined()
    expect(state.select).not.toHaveBeenCalled()
  })

  it('beralih ke org platform bila org aktif adalah tenant lain', async () => {
    state.user = { roles: ['platform_sales'], permissions: ['platform.console.access'] }
    state.tenants = [
      { id: 'customer-org', organizationType: 'customer' },
      { id: 'platform-org', organizationType: 'platform' },
    ]
    state.activeTenantId = 'customer-org'
    expect(await run({ requiresPlatform: true })).toBeUndefined()
    expect(state.select).toHaveBeenCalledWith('platform-org')
  })

  it('menolak bila tidak punya keanggotaan org platform', async () => {
    state.user = { roles: ['platform_sales'], permissions: ['platform.console.access'] }
    state.tenants = [{ id: 'customer-org', organizationType: 'customer' }]
    state.activeTenantId = 'customer-org'
    expect(await run({ requiresPlatform: true })).toEqual({ name: 'forbidden' })
    expect(state.select).not.toHaveBeenCalled()
  })

  it('menolak bila peralihan ke org platform gagal', async () => {
    state.user = { roles: ['platform_sales'], permissions: ['platform.console.access'] }
    state.tenants = [
      { id: 'customer-org', organizationType: 'customer' },
      { id: 'platform-org', organizationType: 'platform' },
    ]
    state.activeTenantId = 'customer-org'
    state.select = vi.fn(async () => {
      throw new Error('switch failed')
    })
    expect(await run({ requiresPlatform: true })).toEqual({ name: 'forbidden' })
  })

  it('menolak user dengan lead.read saja', async () => {
    state.user = { roles: ['member'], permissions: ['lead.read'] }
    expect(await run({ requiresPlatform: true })).toEqual({ name: 'forbidden' })
  })

  it('meloloskan super admin', async () => {
    state.user = { roles: ['super_admin'], permissions: [] }
    expect(await run({ requiresPlatform: true })).toBeUndefined()
  })

  it('pemegang permission melewati cek tenant', async () => {
    state.user = { roles: [], permissions: ['platform.console.access'] }
    expect(await run({ requiresTenant: true })).toBeUndefined()
  })

  it('user tenant tanpa tenant diarahkan ke select-tenant', async () => {
    state.user = { roles: ['member'], permissions: [] }
    expect(await run({ requiresTenant: true })).toEqual({
      name: 'select-tenant',
      query: { redirect: '/x' },
    })
  })
})
