import { apiClient } from '@/lib/api-client'
import type {
  ChangePasswordPayload,
  Identity,
  Me,
  UpdateProfilePayload,
  UserSession,
} from '@/features/profile/types'

interface RawMe {
  id: string
  name: string
  email: string
  username?: string
  phone?: string
  has_password?: boolean
  username_change_available_at?: string | null
  profile?: {
    avatar_url?: string
    bio?: string
    job_title?: string
    department?: string
    company?: string
    address?: string
    timezone?: string
    language?: string
  }
}

interface RawIdentity {
  provider: string
  provider_email: string
  linked_at: string
}

interface RawSession {
  id: string
  device_name?: string
  ip_address?: string
  user_agent?: string
  last_used_at?: string | null
  created_at: string
  expires_at: string
  is_current: boolean
}

function mapMe(raw: RawMe): Me {
  const profile = raw.profile ?? {}
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    username: raw.username ?? '',
    phone: raw.phone ?? '',
    profile: {
      avatarUrl: profile.avatar_url ?? '',
      bio: profile.bio ?? '',
      jobTitle: profile.job_title ?? '',
      department: profile.department ?? '',
      company: profile.company ?? '',
      address: profile.address ?? '',
      timezone: profile.timezone ?? '',
      language: profile.language ?? '',
    },
    hasPassword: raw.has_password ?? false,
    usernameChangeAvailableAt: raw.username_change_available_at ?? null,
  }
}

export const profileApi = {
  async getMe(): Promise<Me> {
    return mapMe(await apiClient.get<RawMe>('/users/me'))
  },

  updateProfile: (p: UpdateProfilePayload) =>
    apiClient.patch('/users/me/profile', {
      name: p.name,
      phone: p.phone,
      bio: p.bio,
      job_title: p.jobTitle,
      department: p.department,
      company: p.company,
      address: p.address,
      timezone: p.timezone,
      language: p.language,
    }),

  uploadAvatar: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    // Content-Type default instance http adalah JSON; tanpa override axios menyerialisasi FormData ke JSON.
    return apiClient.post('/users/me/avatar', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  removeAvatar: () => apiClient.patch('/users/me/avatar', { avatar_url: '' }),

  changeUsername: (username: string) => apiClient.patch('/users/me/username', { username }),

  async listIdentities(): Promise<Identity[]> {
    const raw = await apiClient.get<RawIdentity[]>('/users/me/identities')
    return raw.map((i) => ({
      provider: i.provider,
      providerEmail: i.provider_email,
      linkedAt: i.linked_at,
    }))
  },

  async listSessions(): Promise<UserSession[]> {
    const raw = await apiClient.get<RawSession[]>('/auth/sessions')
    return raw.map((s) => ({
      id: s.id,
      deviceName: s.device_name ?? '',
      ipAddress: s.ip_address ?? '',
      userAgent: s.user_agent ?? '',
      lastUsedAt: s.last_used_at ?? null,
      createdAt: s.created_at,
      expiresAt: s.expires_at,
      isCurrent: s.is_current,
    }))
  },

  revokeSession: (id: string) => apiClient.delete(`/auth/sessions/${id}`),

  logoutOtherDevices: () => apiClient.post('/auth/logout-all', { exclude_current: true }),

  changePassword: (p: ChangePasswordPayload) =>
    apiClient.post('/auth/change-password', {
      current_password: p.currentPassword,
      new_password: p.newPassword,
      new_password_confirmation: p.newPasswordConfirmation,
      logout_other_devices: p.logoutOtherDevices,
    }),

  requestPasswordSetup: (email: string) => apiClient.post('/auth/forgot-password', { email }),
}
