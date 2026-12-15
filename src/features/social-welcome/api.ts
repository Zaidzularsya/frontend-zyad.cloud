import { apiClient } from '@/lib/api-client'

export interface AppLinks {
  android_url: string | null
  ios_url: string | null
}

/** Backend: GET /public/social/app-links (tanpa login). */
export function fetchAppLinks(): Promise<AppLinks> {
  return apiClient.get<AppLinks>('/public/social/app-links')
}
