import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RouteLocationNormalized } from 'vue-router'

const state = vi.hoisted(() => ({
  user: null as unknown,
  hasTenant: false,
}))

vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ user: state.user }) }))
vi.mock('@/stores/tenant.store', () => ({ useTenantStore: () => ({ hasTenant: state.hasTenant }) }))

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
  })

  it('meloloskan pemegang platform.console.access tanpa role super_admin ke route requiresPlatform', () => {
    state.user = { roles: ['platform_sales'], permissions: ['platform.console.access'] }
    expect(run({ requiresPlatform: true })).toBeUndefined()
  })

  it('menolak user dengan lead.read saja', () => {
    state.user = { roles: ['member'], permissions: ['lead.read'] }
    expect(run({ requiresPlatform: true })).toEqual({ name: 'forbidden' })
  })

  it('meloloskan super admin', () => {
    state.user = { roles: ['super_admin'], permissions: [] }
    expect(run({ requiresPlatform: true })).toBeUndefined()
  })

  it('pemegang permission melewati cek tenant', () => {
    state.user = { roles: [], permissions: ['platform.console.access'] }
    expect(run({ requiresTenant: true })).toBeUndefined()
  })

  it('user tenant tanpa tenant diarahkan ke select-tenant', () => {
    state.user = { roles: ['member'], permissions: [] }
    expect(run({ requiresTenant: true })).toEqual({
      name: 'select-tenant',
      query: { redirect: '/x' },
    })
  })
})
