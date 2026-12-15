import { errorCode } from '@/features/catalog/utils/errors'
import { isQuotaExceededError } from '@/features/entitlements/utils/quota-error'

// Jalur upload storage menjawab 409 STORAGE_QUOTA_EXCEEDED; kode umum QUOTA_EXCEEDED tetap diterima.
export function isStorageQuotaError(error: unknown): boolean {
  const status = (error as { response?: { status?: number } } | null)?.response?.status
  if (status === 409 && errorCode(error) === 'STORAGE_QUOTA_EXCEEDED') return true
  return isQuotaExceededError(error)
}
