import { describe, expect, it } from 'vitest'

import { isStorageQuotaError } from './storageQuota'

const err = (status: number, code?: string) => ({ response: { status, data: { code } } })

describe('isStorageQuotaError', () => {
  it('accepts 409 STORAGE_QUOTA_EXCEEDED', () => {
    expect(isStorageQuotaError(err(409, 'STORAGE_QUOTA_EXCEEDED'))).toBe(true)
  })
  it('accepts legacy 409 QUOTA_EXCEEDED', () => {
    expect(isStorageQuotaError(err(409, 'QUOTA_EXCEEDED'))).toBe(true)
  })
  it('rejects non-409 and other codes', () => {
    expect(isStorageQuotaError(err(500, 'STORAGE_QUOTA_EXCEEDED'))).toBe(false)
    expect(isStorageQuotaError(err(409, 'OTHER'))).toBe(false)
    expect(isStorageQuotaError(new Error('x'))).toBe(false)
    expect(isStorageQuotaError(null)).toBe(false)
  })
})
