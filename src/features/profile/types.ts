export interface MeProfile {
  avatarUrl: string
  bio: string
  jobTitle: string
  department: string
  company: string
  address: string
  timezone: string
  language: string
}

export interface Me {
  id: string
  name: string
  email: string
  username: string
  phone: string
  profile: MeProfile
  hasPassword: boolean
  /** ISO time; null bila username boleh diganti sekarang. */
  usernameChangeAvailableAt: string | null
}

export interface UpdateProfilePayload {
  name?: string
  phone?: string
  bio?: string
  jobTitle?: string
  department?: string
  company?: string
  address?: string
  timezone?: string
  language?: string
}

export interface Identity {
  provider: string
  providerEmail: string
  linkedAt: string
}

export interface UserSession {
  id: string
  deviceName: string
  ipAddress: string
  userAgent: string
  lastUsedAt: string | null
  createdAt: string
  expiresAt: string
  isCurrent: boolean
}

export interface ChangePasswordPayload {
  currentPassword: string
  newPassword: string
  newPasswordConfirmation: string
  logoutOtherDevices?: boolean
}
