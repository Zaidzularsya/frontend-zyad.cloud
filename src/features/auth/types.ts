import type { AuthUser } from '@/types/auth'
import type { Tenant } from '@/types/tenant'

export interface LoginPayload {
  email: string
  password: string
  remember: boolean
}

export interface GoogleLoginPayload {
  idToken: string
  remember?: boolean
  deviceName?: string
  /** Hanya mode popup (host tenant); mode redirect dibaca backend dari query + cookie. */
  intent?: 'social' | 'operator'
  attribution?: {
    code: string
    channel: string
    post_id: string
    first_seen_at: string
  }
}

export interface SessionResponse {
  user: AuthUser
  accessToken?: string
  refreshToken?: string
  tenants: Tenant[]
  activeTenantId?: string
}
