import { usersApi } from '@/features/users/api/users.api'
import type { User } from '@/types/user'

/** Slug role global platform, urut dari yang paling berwenang. */
export const PLATFORM_ROLE_SLUGS = [
  'super_admin',
  'platform_support',
  'platform_sales',
  'platform_finance',
  'platform_marketing',
] as const

export type PlatformRoleSlug = (typeof PLATFORM_ROLE_SLUGS)[number]

const STAFF_PAGE_SIZE = 100

/**
 * Staf platform = user yang memegang role global platform. Backend menyaring
 * satu slug per request, jadi hasil digabung dan di-dedupe per user id.
 */
async function listStaff(): Promise<User[]> {
  const pages = await Promise.all(
    PLATFORM_ROLE_SLUGS.map((role) => usersApi.list({ page: 1, per_page: STAFF_PAGE_SIZE, role })),
  )
  const byId = new Map<string, User>()
  for (const page of pages) {
    for (const user of page.data) byId.set(user.id, user)
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'id'))
}

export const teamApi = {
  listStaff,
  // Tanpa organization_id: role dipasang sebagai role global.
  assignRole: (userId: string, roleId: string) => usersApi.assignRole(userId, { role_id: roleId }),
  revokeRole: (userId: string, roleId: string) => usersApi.removeRole(userId, roleId),
  inviteStaff: (payload: { name: string; email: string; roleId: string }) =>
    usersApi.create({
      name: payload.name,
      email: payload.email,
      roles: [{ role_id: payload.roleId }],
      send_invitation: true,
    }),
  setStatus: (userId: string, status: 'active' | 'suspended', reason?: string) =>
    usersApi.updateStatus(userId, { status, reason }),
}
