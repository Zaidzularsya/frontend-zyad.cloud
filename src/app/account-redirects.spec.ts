import type { RouteLocationNormalized } from 'vue-router'
import { describe, expect, it } from 'vitest'

import { router } from '@/app/router'
import { profileTabRedirect, settlementRedirect } from '@/app/account-redirects'

function loc(query: Record<string, string>): RouteLocationNormalized {
  return { query } as unknown as RouteLocationNormalized
}

describe('profileTabRedirect', () => {
  it('redirects account tabs to the account route', () => {
    expect(profileTabRedirect(loc({ tab: 'sesi' }), 'account')).toEqual({
      name: 'account',
      query: { tab: 'sesi' },
    })
    expect(profileTabRedirect(loc({ tab: 'keamanan' }), 'platform-account')).toEqual({
      name: 'platform-account',
      query: { tab: 'keamanan' },
    })
  })
  it('keeps profile and empty tabs on the profile page', () => {
    expect(profileTabRedirect(loc({ tab: 'profil' }), 'account')).toBeUndefined()
    expect(profileTabRedirect(loc({}), 'account')).toBeUndefined()
  })
})

describe('settlementRedirect', () => {
  it('preserves the query', () => {
    expect(settlementRedirect(loc({ page: '2' }))).toEqual({
      name: 'org-balance',
      query: { page: '2' },
    })
  })
})

describe('account routes', () => {
  const byName = (n: string) => router.getRoutes().find((r) => r.name === n)

  it('registers redirects and new routes', () => {
    expect(byName('account-bank')?.redirect).toBeDefined()
    expect(byName('billing-settlement')?.redirect).toBeTypeOf('function')
    expect(byName('billing-usage')?.redirect).toEqual({ name: 'billing', hash: '#pemakaian' })
    expect(byName('org-balance')?.meta.permissions).toEqual(['settlement.read'])
    expect(byName('platform-account')).toBeDefined()
    expect(router.resolve('/app/account').name).toBe('account')
    expect(router.resolve('/app/organization/balance').name).toBe('org-balance')
    expect(router.resolve('/platform/account').name).toBe('platform-account')
  })
})
