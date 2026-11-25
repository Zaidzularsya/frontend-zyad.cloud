// Backend errors are {success, code, message, data?}.
export interface ApiErrorBody {
  code?: string
  message?: string
  data?: { available_at?: string }
}

export function apiErrorBody(error: unknown): ApiErrorBody | undefined {
  if (error && typeof error === 'object' && 'response' in error) {
    return (error as { response?: { data?: ApiErrorBody } }).response?.data
  }
  return undefined
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', { dateStyle: 'long' })
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
}
