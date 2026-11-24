import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.hoisted(() => vi.fn())

vi.mock('@/lib/api-client', () => ({
  apiClient: { get, post: vi.fn() },
}))

import { authApi } from './auth.api'

describe('authApi permissions', () => {
  beforeEach(() => get.mockReset())

  it('menggabungkan permission global dengan permission role organisasi aktif', async () => {
    get.mockResolvedValue({
      permissions: ['catalog_product.read', 'storage.object.read'],
      active_organization_permissions: ['catalog_product.read', 'catalog_product.create'],
    })

    const permissions = await authApi.permissions()

    expect(permissions.sort()).toEqual([
      'catalog_product.create',
      'catalog_product.read',
      'storage.object.read',
    ])
  })

  it('tetap bekerja bila server lama belum mengirim active_organization_permissions', async () => {
    get.mockResolvedValue({ permissions: ['catalog_product.read'] })

    expect(await authApi.permissions()).toEqual(['catalog_product.read'])
  })
})

describe('authApi session', () => {
  beforeEach(() => get.mockReset())

  it('memetakan username dan has_password', async () => {
    get.mockImplementation(async (url: string) =>
      url === '/auth/me'
        ? {
            id: 'u1',
            name: 'Budi',
            email: 'b@x.id',
            username: 'budi.s',
            has_password: true,
            permissions: [],
            roles: [],
            profile: { avatar_url: 'https://cdn/a.png' },
          }
        : [],
    )

    const { user } = await authApi.session()

    expect(user.username).toBe('budi.s')
    expect(user.hasPassword).toBe(true)
    expect(user.avatarUrl).toBe('https://cdn/a.png')
  })
})
