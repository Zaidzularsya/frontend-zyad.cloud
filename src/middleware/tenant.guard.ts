import type { NavigationGuard } from 'vue-router'

import { isTalentHost } from '@/config/env'
import { canUsePlatformConsole } from '@/features/platform-console/access'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'

export const tenantGuard: NavigationGuard = async (to) => {
  const auth = useAuthStore()
  const canUseConsole = canUsePlatformConsole(auth.user)

  if (to.meta.requiresPlatform) {
    if (!canUseConsole) return { name: 'forbidden' }
    // Console hanya berjalan di konteks org platform: backend menolak endpoint platform
    // bila org aktif adalah tenant lain. Pindahkan otomatis bila user anggota org platform.
    const tenantStore = useTenantStore()
    if (!tenantStore.isPlatformOrganization) {
      const platformTenant = tenantStore.tenants.find(
        (tenant) => tenant.organizationType === 'platform',
      )
      if (!platformTenant) return { name: 'forbidden' }
      try {
        await tenantStore.select(platformTenant.id)
      } catch {
        return { name: 'forbidden' }
      }
    }
    return
  }

  // Halaman portal talent di /app/talent/* tidak membutuhkan workspace tenant.
  if (to.meta.talentArea === true || to.meta.requiresTenant === false) {
    return
  }

  // Pada subdomain talent.* semua route /app/* non-talent diarahkan ke portal talent agar
  // peserta hanya melihat menu khusus talent (CRM/billing/MikroTik/tenant disembunyikan).
  if (isTalentHost() && to.path.startsWith('/app')) {
    return { name: 'talent-status' }
  }

  if (canUseConsole) return

  if (!to.meta.requiresTenant) return
  if (!useTenantStore().hasTenant) {
    return { name: 'select-tenant', query: { redirect: to.fullPath } }
  }
}
