import { describe, expect, it } from 'vitest'
import { resolvePostLoginRedirect } from './post-login-redirect'

function authWithRoles(roles: string[], permissions: string[] = []) {
  return { user: { roles, permissions } } as unknown as Parameters<
    typeof resolvePostLoginRedirect
  >[0]
}

describe('resolvePostLoginRedirect', () => {
  it('defaults super_admin to /platform/dashboard when there is no redirect query', () => {
    expect(resolvePostLoginRedirect(authWithRoles(['super_admin']), undefined)).toBe(
      '/platform/dashboard',
    )
  })

  it('pemegang platform.console.access tanpa role super_admin masuk /platform/dashboard', () => {
    const auth = authWithRoles(['platform_sales'], ['platform.console.access'])
    expect(resolvePostLoginRedirect(auth, undefined)).toBe('/platform/dashboard')
    expect(resolvePostLoginRedirect(auth, '/app/crm')).toBe('/platform/dashboard')
  })

  it('defaults a regular user to /app/dashboard when there is no redirect query', () => {
    expect(resolvePostLoginRedirect(authWithRoles(['member']), undefined)).toBe('/app/dashboard')
  })

  it('ignores a stray /app redirect for super_admin and falls back to /platform/dashboard', () => {
    expect(resolvePostLoginRedirect(authWithRoles(['super_admin']), '/app/dashboard')).toBe(
      '/platform/dashboard',
    )
  })

  it('still honors a /platform redirect for super_admin', () => {
    expect(
      resolvePostLoginRedirect(authWithRoles(['super_admin']), '/platform/billing-plans'),
    ).toBe('/platform/billing-plans')
  })

  it('honors any redirect for a regular user', () => {
    expect(resolvePostLoginRedirect(authWithRoles(['member']), '/app/billing')).toBe('/app/billing')
  })

  it('honors a same-origin relative path such as /selamat-datang', () => {
    expect(resolvePostLoginRedirect(authWithRoles(['member']), '/selamat-datang')).toBe(
      '/selamat-datang',
    )
  })

  it.each([
    '//evil.example',
    'https://evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    'foo',
  ])('rejects unsafe redirect %s and falls back to the default', (bad) => {
    expect(resolvePostLoginRedirect(authWithRoles(['member']), bad)).toBe('/app/dashboard')
  })
})
