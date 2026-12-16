import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { computed, ref } from 'vue'

const state = vi.hoisted(() => ({
  path: '/platform/users/u-target',
  targetRoles: [] as Array<{ id: string; name: string; slug: string; assigned_at: string }>,
  rolesOptions: [] as Array<{ enabled?: unknown }>,
  permissionsOptions: [] as Array<{ enabled?: unknown }>,
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: state.path, params: { id: 'u-target' } }),
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock('@/features/users/api/users.queries', () => {
  const mutation = () => ({ isPending: ref(false), mutateAsync: vi.fn() })
  const listQuery = (bucket: Array<{ enabled?: unknown }>) => (options?: { enabled?: unknown }) => {
    bucket.push(options ?? {})
    return { isPending: ref(false), data: ref([]) }
  }
  return {
    useUserDetailQuery: () => ({
      isPending: ref(false),
      isError: ref(false),
      refetch: vi.fn(),
      data: computed(() => ({
        id: 'u-target',
        name: 'Target',
        email: 't@x.id',
        username: 'target',
        status: 'active',
        roles: state.targetRoles,
        direct_permissions: [],
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      })),
    }),
    useRolesQuery: listQuery(state.rolesOptions),
    usePermissionsQuery: listQuery(state.permissionsOptions),
    useUpdateUserStatusMutation: mutation,
    useDeleteUserMutation: mutation,
    useRestoreUserMutation: mutation,
    useAssignRoleMutation: mutation,
    useRemoveRoleMutation: mutation,
    useAssignPermissionMutation: mutation,
    useRemovePermissionMutation: mutation,
  }
})

import { useAuthStore } from '@/stores/auth.store'
import UserDetailPage from './UserDetailPage.vue'

const role = (slug: string) => ({ id: slug, name: slug, slug, assigned_at: '2026-12-01T00:00:00Z' })

async function render(actor: { roles: string[]; permissions: string[] }, targetRoles: string[]) {
  setActivePinia(createPinia())
  useAuthStore().user = { id: 'actor', name: 'A', email: 'a@x.id', ...actor } as never
  state.targetRoles = targetRoles.map(role)
  state.rolesOptions.length = 0
  state.permissionsOptions.length = 0
  const w = mount(UserDetailPage, {
    global: { stubs: { PageHeader: { template: '<div><slot /></div>' } } },
  })
  await flushPromises()
  return w
}

const enabledOf = (opts: { enabled?: unknown }) => {
  const value = opts.enabled
  if (value === undefined) return true
  return typeof value === 'object' && value !== null && 'value' in value
    ? Boolean((value as { value: unknown }).value)
    : Boolean(value)
}

const ALL = [
  'user.read',
  'user.delete',
  'user.restore',
  'user.update_status',
  'role.read',
  'role.assign',
  'permission.read',
  'permission.manage',
]

describe('UserDetailPage gating', () => {
  it('Support (user.read + user.update_status) pada pengguna tenant: hanya status, tanpa hapus/pulihkan, tanpa query role/permission', async () => {
    const w = await render(
      { roles: ['platform_support'], permissions: ['user.read', 'user.update_status'] },
      ['member'],
    )
    expect(w.text()).toContain('Terapkan status')
    expect(w.text()).not.toContain('Hapus')
    expect(w.text()).not.toContain('Pulihkan')
    expect(w.text()).not.toContain('Allow')
    expect(state.rolesOptions.every((o) => !enabledOf(o))).toBe(true)
    expect(state.permissionsOptions.every((o) => !enabledOf(o))).toBe(true)
  })

  it('Support pada akun staf: aksi status disembunyikan', async () => {
    const w = await render(
      { roles: ['platform_support'], permissions: ['user.read', 'user.update_status'] },
      ['platform_sales'],
    )
    expect(w.text()).not.toContain('Terapkan status')
    expect(w.text()).not.toContain('Hapus')
  })

  it('non super admin dengan semua izin tetap tidak bisa mengubah akun super admin', async () => {
    const w = await render({ roles: ['admin'], permissions: ALL }, ['super_admin'])
    expect(w.text()).not.toContain('Terapkan status')
    expect(w.text()).not.toContain('Hapus')
    expect(w.text()).not.toContain('Pulihkan')
  })

  it('super admin pada akun staf melihat semua aksi dan query role/permission aktif', async () => {
    const w = await render({ roles: ['super_admin'], permissions: ALL }, ['platform_sales'])
    expect(w.text()).toContain('Terapkan status')
    expect(w.text()).toContain('Hapus')
    expect(w.text()).toContain('Pulihkan')
    expect(state.rolesOptions.some((o) => enabledOf(o))).toBe(true)
    expect(state.permissionsOptions.some((o) => enabledOf(o))).toBe(true)
  })

  it('admin /app dengan semua izin pada pengguna biasa melihat semua aksi', async () => {
    state.path = '/app/users/u-target'
    const w = await render({ roles: ['admin'], permissions: ALL }, ['member'])
    expect(w.text()).toContain('Terapkan status')
    expect(w.text()).toContain('Hapus')
    expect(w.text()).toContain('Pulihkan')
    state.path = '/platform/users/u-target'
  })
})
