import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.hoisted(() => vi.fn())
const post = vi.hoisted(() => vi.fn())
const patch = vi.hoisted(() => vi.fn())

vi.mock('@/lib/api-client', () => ({
  apiClient: { get, post, patch, delete: vi.fn() },
}))

import { profileApi } from './profile.api'

const raw = {
  id: 'u1',
  name: 'Budi',
  email: 'budi@example.com',
  username: 'budi.s',
  phone: '0812',
  has_password: true,
  username_change_available_at: null,
  profile: {
    avatar_url: 'https://cdn/a.png',
    bio: 'hi',
    job_title: 'Dev',
    department: 'IT',
    company: 'Zyad',
    address: 'Jakarta',
    timezone: 'Asia/Jakarta',
    language: 'id',
  },
}

describe('profileApi', () => {
  beforeEach(() => {
    get.mockReset()
    post.mockReset()
    patch.mockReset()
  })

  it('getMe memetakan snake_case ke camelCase', async () => {
    get.mockResolvedValue(raw)

    const me = await profileApi.getMe()

    expect(get).toHaveBeenCalledWith('/users/me')
    expect(me).toEqual({
      id: 'u1',
      name: 'Budi',
      email: 'budi@example.com',
      username: 'budi.s',
      phone: '0812',
      hasPassword: true,
      usernameChangeAvailableAt: null,
      profile: {
        avatarUrl: 'https://cdn/a.png',
        bio: 'hi',
        jobTitle: 'Dev',
        department: 'IT',
        company: 'Zyad',
        address: 'Jakarta',
        timezone: 'Asia/Jakarta',
        language: 'id',
      },
    })
  })

  it('usernameChangeAvailableAt null tetap null dan nilai string dipertahankan', async () => {
    get.mockResolvedValue({ ...raw, username_change_available_at: null })
    expect((await profileApi.getMe()).usernameChangeAvailableAt).toBeNull()

    get.mockResolvedValue({ ...raw, username_change_available_at: '2026-12-01T00:00:00Z' })
    expect((await profileApi.getMe()).usernameChangeAvailableAt).toBe('2026-12-01T00:00:00Z')
  })

  it('field opsional yang hilang menjadi string kosong', async () => {
    get.mockResolvedValue({ id: 'u1', name: 'B', email: 'b@x.id', has_password: false })

    const me = await profileApi.getMe()

    expect(me.username).toBe('')
    expect(me.phone).toBe('')
    expect(me.hasPassword).toBe(false)
    expect(me.profile.avatarUrl).toBe('')
    expect(me.usernameChangeAvailableAt).toBeNull()
  })

  it('removeAvatar mengirim avatar_url kosong', async () => {
    patch.mockResolvedValue({})
    await profileApi.removeAvatar()
    expect(patch).toHaveBeenCalledWith('/users/me/avatar', { avatar_url: '' })
  })

  it('logoutOtherDevices mengecualikan sesi saat ini', async () => {
    post.mockResolvedValue(undefined)
    await profileApi.logoutOtherDevices()
    expect(post).toHaveBeenCalledWith('/auth/logout-all', { exclude_current: true })
  })

  it('requestPasswordSetup memakai forgot-password', async () => {
    post.mockResolvedValue(undefined)
    await profileApi.requestPasswordSetup('a@b.id')
    expect(post).toHaveBeenCalledWith('/auth/forgot-password', { email: 'a@b.id' })
  })

  it('changePassword memetakan payload ke snake_case', async () => {
    post.mockResolvedValue(undefined)
    await profileApi.changePassword({
      currentPassword: 'a',
      newPassword: 'b',
      newPasswordConfirmation: 'b',
      logoutOtherDevices: true,
    })
    expect(post).toHaveBeenCalledWith('/auth/change-password', {
      current_password: 'a',
      new_password: 'b',
      new_password_confirmation: 'b',
      logout_other_devices: true,
    })
  })
})
