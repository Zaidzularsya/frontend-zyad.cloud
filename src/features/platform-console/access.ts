import type { AuthUser } from '@/types/auth'

export const PLATFORM_CONSOLE_PERMISSION = 'platform.console.access' as const

/**
 * Akses console platform ditentukan oleh permission, bukan role. `super_admin`
 * tetap diterima sebagai fallback agar sesi lama (permission belum termuat)
 * tidak terkunci; backend juga memberi permission ini ke super_admin.
 */
export function canUsePlatformConsole(user: AuthUser | null | undefined): boolean {
  if (!user) return false
  return (
    (user.permissions?.includes(PLATFORM_CONSOLE_PERMISSION) ?? false) ||
    (user.roles?.includes('super_admin') ?? false)
  )
}

/** Akun staf platform: pemegang `super_admin` atau role `platform_*` (global). */
export function isPlatformStaffAccount(roleSlugs: readonly string[] | undefined): boolean {
  return (roleSlugs ?? []).some((slug) => slug === 'super_admin' || slug.startsWith('platform_'))
}

const PLATFORM_ROLE_LABELS: ReadonlyArray<readonly [string, string]> = [
  ['super_admin', 'Super Admin'],
  ['platform_support', 'Support'],
  ['platform_sales', 'Sales'],
  ['platform_finance', 'Finance'],
  ['platform_marketing', 'Marketing'],
]

/** Label role platform untuk ditampilkan; super admin diutamakan, selain itu `null`. */
export function platformRoleLabel(roles: readonly string[] | undefined): string | null {
  if (!roles) return null
  for (const [slug, label] of PLATFORM_ROLE_LABELS) {
    if (roles.includes(slug)) return label
  }
  return null
}
