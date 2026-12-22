import { describe, expect, it } from 'vitest'

import { buildTenantActionItems, formatStorageBytes, isolationModeLabel } from './dashboard-format'

describe('buildTenantActionItems', () => {
  it('mengurutkan item dari paling mendesak dan menyembunyikan hitungan 0', () => {
    const res = buildTenantActionItems([
      { key: 'new-submissions', count: 50, status: 'ready', capped: 50 },
      { key: 'customer-overdue-invoices', count: 4, status: 'ready' },
      { key: 'mikrotik-unhealthy-routers', count: 0, status: 'ready' },
      {
        key: 'mikrotik-pending-restore',
        count: 1,
        status: 'ready',
        detail: 'terlama 18 menit',
      },
      { key: 'mikrotik-failed-tasks', count: 2, status: 'ready' },
    ])

    expect(res.allClear).toBe(false)
    expect(res.items.map((i) => i.key)).toEqual([
      'mikrotik-pending-restore',
      'mikrotik-failed-tasks',
      'customer-overdue-invoices',
      'new-submissions',
    ])
    expect(res.items[0]?.severity).toBe('critical')
    expect(res.items[0]?.text).toContain('terlama 18 menit')
    expect(res.items[3]?.text).toContain('50+')
  })

  it('allClear true hanya bila semua sumber ready dan hitungannya 0', () => {
    expect(
      buildTenantActionItems([
        { key: 'workspace-open-bills', count: 0, status: 'ready' },
        { key: 'customer-overdue-invoices', count: 0, status: 'ready' },
      ]).allClear,
    ).toBe(true)

    expect(
      buildTenantActionItems([
        { key: 'workspace-open-bills', count: 0, status: 'ready' },
        { key: 'customer-overdue-invoices', count: null, status: 'loading' },
      ]).allClear,
    ).toBe(false)
  })

  it('mempertahankan sumber error agar bisa dicoba ulang', () => {
    const res = buildTenantActionItems([
      { key: 'mikrotik-unhealthy-routers', count: null, status: 'error' },
    ])
    expect(res.allClear).toBe(false)
    expect(res.items[0]).toMatchObject({
      key: 'mikrotik-unhealthy-routers',
      status: 'error',
      text: 'Status router MikroTik',
    })
  })
})

describe('helper format tenant console', () => {
  it('menerjemahkan mode isolir ke Bahasa Indonesia', () => {
    expect(isolationModeLabel('simulation')).toBe('Simulasi')
    expect(isolationModeLabel('pilot')).toBe('Pilot')
    expect(isolationModeLabel('active')).toBe('Aktif')
    expect(isolationModeLabel('paused')).toBe('Dijeda')
    expect(isolationModeLabel(undefined)).toBe('Belum diatur')
  })

  it('memformat ukuran penyimpanan dalam satuan ringkas', () => {
    expect(formatStorageBytes(0)).toBe('0 B')
    expect(formatStorageBytes(1024)).toBe('1 KB')
    expect(formatStorageBytes(1536 * 1024 * 1024)).toBe('1,5 GB')
  })
})
