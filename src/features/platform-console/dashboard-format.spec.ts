import { describe, expect, it } from 'vitest'

import {
  buildActionItems,
  cappedCount,
  compactRupiah,
  countDueWithin,
  countRecentSince,
  formatDashboardDate,
  greetingFor,
  jakartaDateRange,
  type ActionSource,
} from './dashboard-format'

describe('greetingFor', () => {
  it('memakai jam Asia/Jakarta', () => {
    expect(greetingFor(new Date('2026-12-16T17:30:00Z'))).toBe('Selamat malam')
    expect(greetingFor(new Date('2026-12-17T01:00:00Z'))).toBe('Selamat pagi')
    expect(greetingFor(new Date('2026-12-17T05:00:00Z'))).toBe('Selamat siang')
    expect(greetingFor(new Date('2026-12-17T09:00:00Z'))).toBe('Selamat sore')
  })
})

describe('greetingFor batas jam', () => {
  it.each([
    ['2026-12-16T20:59:00Z', 'Selamat malam'], // 03:59 WIB
    ['2026-12-16T21:00:00Z', 'Selamat pagi'], // 04:00 WIB
    ['2026-12-17T03:59:00Z', 'Selamat pagi'], // 10:59 WIB
    ['2026-12-17T04:00:00Z', 'Selamat siang'], // 11:00 WIB
  ])('%s -> %s', (iso, expected) => {
    expect(greetingFor(new Date(iso))).toBe(expected)
  })
})

describe('formatDashboardDate', () => {
  it('format id-ID Asia/Jakarta', () => {
    expect(formatDashboardDate(new Date('2026-12-17T01:00:00Z'))).toBe('Kamis, 17 Des 2026')
  })
})

describe('jakartaDateRange', () => {
  it('to = hari ini WIB, from = to - (days-1)', () => {
    expect(jakartaDateRange(new Date('2026-12-16T17:30:00Z'), 7)).toEqual({
      from: '2026-12-11',
      to: '2026-12-17',
    })
  })
})

describe('cappedCount', () => {
  it('menambah plus di batas', () => {
    expect(cappedCount(50, 50)).toBe('50+')
    expect(cappedCount(49, 50)).toBe('49')
    expect(cappedCount(3, Infinity)).toBe('3')
  })
})

describe('countRecentSince', () => {
  it('menghitung tanggal dalam rentang hari', () => {
    const now = new Date('2026-12-17T01:00:00Z')
    const day = 24 * 3600 * 1000
    const dates = [1, 6, 8].map((d) => new Date(now.getTime() - d * day).toISOString())
    expect(countRecentSince(dates, now, 7)).toBe(2)
  })
})

describe('countRecentSince batas', () => {
  it('tepat 7x24 jam termasuk (>=), 1 ms lebih lama tidak', () => {
    const now = new Date('2026-12-17T01:00:00Z')
    const edge = now.getTime() - 7 * 24 * 3600 * 1000
    expect(countRecentSince([new Date(edge).toISOString()], now, 7)).toBe(1)
    expect(countRecentSince([new Date(edge - 1).toISOString()], now, 7)).toBe(0)
  })
})

describe('countDueWithin', () => {
  it('menjumlah tagihan dalam horizon', () => {
    const items = [
      { bill_on: '2026-12-20', amount: '100000' },
      { bill_on: '2026-12-31', amount: '5' },
    ]
    expect(countDueWithin(items, new Date('2026-12-17T01:00:00Z'), 14)).toEqual({
      count: 1,
      total: 100000,
    })
  })
})

describe('buildActionItems', () => {
  const ready = (key: ActionSource['key'], count: number, extra = {}): ActionSource => ({
    key,
    count,
    status: 'ready',
    ...extra,
  })
  const allZero = (): ActionSource[] => [
    ready('moderation', 0),
    ready('failed-invoices', 0),
    ready('payout-pending', 0),
    ready('failed-notifications', 0),
  ]

  it('semua ready 0 -> bersih', () => {
    expect(buildActionItems(allZero())).toEqual({ items: [], allClear: true })
  })

  it('satu error tidak dianggap bersih', () => {
    const src = allZero()
    src[1] = { key: 'failed-invoices', count: null, status: 'error' }
    const r = buildActionItems(src)
    expect(r.allClear).toBe(false)
    expect(r.items).toHaveLength(1)
    expect(r.items[0]).toMatchObject({
      key: 'failed-invoices',
      status: 'error',
      text: 'Invoice gagal terkirim',
    })
  })

  it('sumber ready tanpa angka (null) diperlakukan memuat, bukan bersih', () => {
    const r = buildActionItems([{ key: 'moderation', count: null, status: 'ready' }])
    expect(r.allClear).toBe(false)
    expect(r.items).toHaveLength(1)
    expect(r.items[0]).toMatchObject({ key: 'moderation', status: 'loading' })
  })

  it('loading disertakan dan bukan bersih', () => {
    const r = buildActionItems([{ key: 'moderation', count: null, status: 'loading' }])
    expect(r.items[0]!.text).toBe('Laporan konten')
    expect(r.allClear).toBe(false)
  })

  it('count di batas memakai plus', () => {
    const r = buildActionItems([ready('failed-invoices', 50, { capped: 50 })])
    expect(r.items[0]!.text).toBe('50+ invoice gagal terkirim')
    expect(r.items[0]!.actionLabel).toBe('Lihat invoice')
    expect(r.items[0]!.destination).toBe('Invoice')
  })

  it('urutan tetap walau input diacak', () => {
    const r = buildActionItems([
      ready('failed-notifications', 5),
      ready('payout-pending', 2),
      ready('moderation', 1),
      ready('failed-invoices', 3),
    ])
    expect(r.items.map((i) => i.key)).toEqual([
      'moderation',
      'failed-invoices',
      'payout-pending',
      'failed-notifications',
    ])
    expect(r.items[3]!.text).toBe('5 email atau WhatsApp sistem gagal (7 hari)')
    expect(r.items[2]!.text).toBe('2 rekening tenant menunggu verifikasi')
    expect(r.items[0]!.text).toBe('1 laporan konten menunggu ditinjau')
  })

  it('meneruskan sample', () => {
    const r = buildActionItems([ready('failed-notifications', 5, { sample: 'P-12' })])
    expect(r.items[0]!.sample).toBe('P-12')
  })
})

describe('compactRupiah', () => {
  it('memakai koma desimal id-ID', () => {
    expect(compactRupiah(1_500_000)).toBe('Rp 1,5 jt')
    expect(compactRupiah(2_300_000_000)).toBe('Rp 2,3 M')
    expect(compactRupiah(42_000_000)).toBe('Rp 42 jt')
  })
})
