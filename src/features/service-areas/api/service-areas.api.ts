import { http } from '@/lib/http'

import type { RegionItem } from './regions.api'

export interface ServiceAreaView {
  items: RegionItem[]
  used: number
  /** `null` = tanpa batas. */
  limit: number | null
  over_limit: boolean
}

interface ServiceAreaResponse {
  success: boolean
  data: ServiceAreaView
}

export const serviceAreasApi = {
  get: () =>
    http.get<ServiceAreaResponse>('/app/service-areas').then((response) => response.data.data),
  replace: (regionCodes: string[]) =>
    http
      .put<ServiceAreaResponse>('/app/service-areas', { region_codes: regionCodes })
      .then((response) => response.data.data),
}
