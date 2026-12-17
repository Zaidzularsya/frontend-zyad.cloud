import { describe, expect, it } from 'vitest'

import {
  canProvision,
  healthIssueLabel,
  healthLabel,
  nextStatusAction,
  tenantApiErrorMessage,
} from './tenant-format'

const err = (status: number, code?: string, message?: string) => ({
  response: { status, data: { code, message } },
})

describe('nextStatusAction', () => {
  it('active tenant -> Tangguhkan', () => {
    expect(nextStatusAction('active', 'customer')).toEqual({
      target: 'suspended',
      label: 'Tangguhkan',
    })
  })
  it('suspended/disabled tenant -> Aktifkan kembali', () => {
    const expected = { target: 'active', label: 'Aktifkan kembali' }
    expect(nextStatusAction('suspended', 'customer')).toEqual(expected)
    expect(nextStatusAction('disabled', 'customer')).toEqual(expected)
  })
  it('platform dan status lain -> null', () => {
    expect(nextStatusAction('active', 'platform')).toBeNull()
    expect(nextStatusAction('pending', 'customer')).toBeNull()
  })
})

describe('canProvision', () => {
  it('hanya pending dan provisioning_failed', () => {
    expect(canProvision('provisioning_failed')).toBe(true)
    expect(canProvision('pending')).toBe(true)
    expect(canProvision('active')).toBe(false)
  })
})

describe('tenantApiErrorMessage', () => {
  it('memetakan status', () => {
    expect(tenantApiErrorMessage(err(409, 'ORGANIZATION_STATUS_STALE'))).toBe(
      'Status tenant sudah berubah. Muat ulang lalu coba lagi.',
    )
    expect(tenantApiErrorMessage(err(403))).toBe('Anda tidak punya izin untuk tindakan ini.')
    expect(tenantApiErrorMessage(err(404))).toBe('Tenant tidak ditemukan.')
  })
  it('5xx dan jaringan tidak membocorkan pesan server', () => {
    expect(
      tenantApiErrorMessage(err(500, 'X', 'failed to upsert organization entitlement override')),
    ).toBe('Terjadi kesalahan. Coba lagi.')
    expect(tenantApiErrorMessage(new Error('Network Error'))).toBe('Terjadi kesalahan. Coba lagi.')
  })
  it('fallback ke pesan server atau default', () => {
    expect(tenantApiErrorMessage(err(422, 'X', 'Alasan wajib diisi'))).toBe('Alasan wajib diisi')
    expect(tenantApiErrorMessage(err(400, 'X', 'Input salah'))).toBe('Input salah')
    expect(tenantApiErrorMessage(err(500))).toBe('Terjadi kesalahan. Coba lagi.')
    expect(tenantApiErrorMessage(null)).toBe('Terjadi kesalahan. Coba lagi.')
  })
})

describe('healthLabel / healthIssueLabel', () => {
  it('memetakan status', () => {
    expect(healthLabel('healthy')).toBe('Sehat')
    expect(healthLabel('degraded')).toBe('Perlu perhatian')
    expect(healthLabel('mystery')).toBe('mystery')
  })
  it('memetakan issue yang dikenal dan meneruskan yang tidak dikenal', () => {
    expect(healthIssueLabel('data placement is not available')).toBe('Lokasi data belum tersedia')
    expect(healthIssueLabel('active organization owner is missing')).toBe('Belum ada pemilik aktif')
    expect(healthIssueLabel('organization is not active')).toBe('Tenant tidak aktif')
    expect(healthIssueLabel('one or more domains failed verification')).toBe(
      'Ada domain yang gagal diverifikasi',
    )
    expect(healthIssueLabel('one or more domains failed SSL provisioning')).toBe(
      'Ada domain yang gagal mendapatkan SSL',
    )
    expect(healthIssueLabel('something new')).toBe('something new')
  })
})
