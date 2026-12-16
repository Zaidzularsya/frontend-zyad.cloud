import type { NavigationGuard } from 'vue-router'

import { canUsePlatformConsole } from '@/features/platform-console/access'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'

export const tenantGuard: NavigationGuard = (to) => {
  const auth = useAuthStore()
  const canUseConsole = canUsePlatformConsole(auth.user)

  if (to.meta.requiresPlatform && !canUseConsole) {
    return { name: 'forbidden' }
  }

  if (canUseConsole) return

  if (!to.meta.requiresTenant) return
  if (!useTenantStore().hasTenant) {
    return { name: 'select-tenant', query: { redirect: to.fullPath } }
  }
}
