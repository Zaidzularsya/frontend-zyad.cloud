import { http } from '@/lib/http'

export interface RegionItem {
  code: string
  parent_code: string | null
  level: 'province' | 'regency' | 'district'
  name: string
  regency_kind: 'kabupaten' | 'kota' | null
  regency_name: string | null
  province_name: string | null
}

interface RegionListResponse {
  success: boolean
  data: RegionItem[]
}

export const regionsApi = {
  // Tanpa `parent` backend mengembalikan daftar provinsi.
  children: (parent?: string) =>
    http
      .get<RegionListResponse>('/public/regions', { params: parent ? { parent } : undefined })
      .then((response) => response.data.data),
  search: (q: string, options: { limit?: number } = {}) =>
    http
      .get<RegionListResponse>('/public/regions/search', {
        params: { q, level: 'district', limit: options.limit ?? 20 },
      })
      .then((response) => response.data.data),
  searchRegencies: (q: string, options: { limit?: number } = {}) =>
    http
      .get<RegionListResponse>('/public/regions/search', {
        params: { q, level: 'regency', limit: options.limit ?? 20 },
      })
      .then((response) => response.data.data),
}

// "Cikarang Utara — Kabupaten Bekasi, Jawa Barat"
export function regionLabel(region: RegionItem): string {
  const parents = [region.regency_name, region.province_name].filter(Boolean).join(', ')
  return parents ? `${region.name} — ${parents}` : region.name
}
