import { describe, expect, it } from 'vitest'
import type { AuthUser } from '@/types/auth'
import { canUsePlatformConsole, isPlatformStaffAccount, platformRoleLabel } from './access'

const user = (over: Partial<AuthUser>): AuthUser =>
  ({ id: '1', name: 'A', email: 'a@x.id', permissions: [], roles: [], ...over }) as AuthUser

describe('canUsePlatformConsole', () => {
  it('true untuk pemegang permission platform.console.access', () => {
    expect(canUsePlatformConsole(user({ permissions: ['platform.console.access'] }))).toBe(true)
  })
  it('true untuk super_admin walau permission belum termuat', () => {
    expect(canUsePlatformConsole(user({ roles: ['super_admin'] }))).toBe(true)
  })
  it('false untuk user tenant biasa dan user kosong', () => {
    expect(canUsePlatformConsole(user({ permissions: ['lead.read'] }))).toBe(false)
    expect(canUsePlatformConsole(null)).toBe(false)
    expect(canUsePlatformConsole(undefined)).toBe(false)
  })
})

describe('platformRoleLabel', () => {
  it('memetakan role platform', () => {
    expect(platformRoleLabel(['member', 'platform_sales'])).toBe('Sales')
    expect(platformRoleLabel(['platform_support'])).toBe('Support')
    expect(platformRoleLabel(['platform_finance'])).toBe('Finance')
    expect(platformRoleLabel(['platform_marketing'])).toBe('Marketing')
  })
  it('mengutamakan super admin', () => {
    expect(platformRoleLabel(['platform_sales', 'super_admin'])).toBe('Super Admin')
  })
  it('null bila bukan role platform', () => {
    expect(platformRoleLabel(['member'])).toBeNull()
    expect(platformRoleLabel(undefined)).toBeNull()
  })
})

describe('isPlatformStaffAccount', () => {
  it('true untuk super_admin dan role platform_*', () => {
    expect(isPlatformStaffAccount(['super_admin'])).toBe(true)
    expect(isPlatformStaffAccount(['member', 'platform_finance'])).toBe(true)
  })
  it('false untuk role tenant dan daftar kosong', () => {
    expect(isPlatformStaffAccount(['owner', 'admin'])).toBe(false)
    expect(isPlatformStaffAccount(undefined)).toBe(false)
  })
})
