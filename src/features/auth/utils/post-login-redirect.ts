import { isTalentHost } from '@/config/env'
import { canUsePlatformConsole } from '@/features/platform-console/access'
import type { useAuthStore } from '@/stores/auth.store'

/** Hanya path relatif same-origin: diawali satu `/`, bukan `//`, `/\`, atau skema. */
export function isSafeRedirectPath(value: string): boolean {
  return /^\/(?![/\\])/.test(value)
}

export function resolvePostLoginRedirect(
  auth: ReturnType<typeof useAuthStore>,
  redirectQuery: unknown,
): string {
  const canUseConsole = canUsePlatformConsole(auth.user)
  const onTalentHost = isTalentHost()
  const defaultRedirect = canUseConsole
    ? onTalentHost
      ? '/platform/talent/applications'
      : '/platform/dashboard'
    : onTalentHost
      ? '/app/talent/status'
      : '/app/dashboard'

  if (typeof redirectQuery !== 'string' || !isSafeRedirectPath(redirectQuery)) {
    return defaultRedirect
  }

  // A console user (super_admin / platform staff) can end up with a stray ?redirect=/app/... (old bookmark,
  // browser autocomplete, a stale link) from before they ever picked a
  // tenant. Honoring it would silently drop them into the tenant shell
  // instead of Platform Admin, which is never what they meant — send them
  // to the platform default instead. Any /platform/... redirect (or
  // anything else) is still honored as-is.
  if (canUseConsole && redirectQuery.startsWith('/app')) {
    return defaultRedirect
  }

  return redirectQuery
}
