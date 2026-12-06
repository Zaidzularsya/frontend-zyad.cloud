import { http } from '@/lib/http'
import type { FileCategory, FileOrigin } from '@/features/storage/utils/fileTypes'
import type { ApiEnvelope, PaginatedResponse } from '@/types/api'

export type StorageObjectClass = 'public' | 'private'

export interface StorageObject {
  id: string
  organization_id: string
  storage_key: string
  filename: string
  mime_type: string
  size_bytes: number
  class: StorageObjectClass
  label?: string
  created_by: string
  created_at: string
  updated_at: string
  owner_name?: string
  category: FileCategory
  origin: FileOrigin
  public_url?: string
}

export interface StorageListParams {
  page?: number
  per_page?: number
  q?: string
  category?: FileCategory
  sort?: 'created_at' | 'name' | 'size'
  order?: 'asc' | 'desc'
}

export interface StorageSummary {
  used_bytes: number
  limit_bytes?: number | null
  categories: { key: FileCategory; count: number; size_bytes: number }[]
  landing_media: { count: number; size_bytes: number }
}

export interface StorageUsage {
  used_bytes: number
  limit_bytes?: number | null
}

export interface StorageDownloadResult {
  object_key: string
  download_url: string
  method: string
  expires_at: string
}

async function unwrap<T>(promise: Promise<{ data: ApiEnvelope<T> }>): Promise<T> {
  const response = await promise
  return response.data.data
}

export const storageApi = {
  list: () => unwrap<StorageObject[]>(http.get('/admin/storage/objects')),

  upload: (file: File, options: { class?: StorageObjectClass; label?: string } = {}) => {
    const form = new FormData()
    form.append('file', file)
    if (options.class) form.append('class', options.class)
    if (options.label) form.append('label', options.label)
    return unwrap<StorageObject>(
      http.post('/admin/storage/objects', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    )
  },

  delete: (id: string) => unwrap<null>(http.delete(`/admin/storage/objects/${id}`)),

  // unwrap membuang meta, jadi envelope penuh dibaca langsung dari response axios.
  listPage: async (params: StorageListParams): Promise<PaginatedResponse<StorageObject>> => {
    const response = await http.get<PaginatedResponse<StorageObject>>('/admin/storage/objects', {
      params,
    })
    return { data: response.data.data, meta: response.data.meta }
  },

  summary: () => unwrap<StorageSummary>(http.get('/admin/storage/objects/summary')),

  changeAccess: (id: string, cls: StorageObjectClass) =>
    unwrap<StorageObject>(http.patch(`/admin/storage/objects/${id}`, { class: cls })),

  download: (id: string, disposition?: 'attachment' | 'inline') =>
    unwrap<StorageDownloadResult>(
      http.get(`/admin/storage/objects/${id}/download`, {
        params: disposition ? { disposition } : undefined,
      }),
    ),

  getUsage: () => unwrap<StorageUsage>(http.get('/admin/storage/objects/usage')),
}
