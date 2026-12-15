import { describe, expect, it } from 'vitest'

import {
  formatTimeWib,
  hasActiveFilters,
  monthRange,
  recentMonths,
  shortReference,
  signedAmount,
  toFilterParams,
} from './ledger-view'

describe('ledger-view', () => {
  it('maps a month to its inclusive first and last day', () => {
    expect(monthRange('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })

  it('builds API params and drops empty filters', () => {
    expect(toFilterParams({ kind: '', month: '', search: '   ' })).toEqual({})
    expect(toFilterParams({ kind: 'settlement', month: '2026-11', search: ' inv ' })).toEqual({
      kind: 'settlement',
      from: '2026-11-01',
      to: '2026-11-30',
      search: 'inv',
    })
    expect(hasActiveFilters({ kind: '', month: '', search: ' ' })).toBe(false)
    expect(hasActiveFilters({ kind: '', month: '2026-11', search: '' })).toBe(true)
  })

  it('lists recent months in WIB, current month first', () => {
    // 30 Nov 2026 18:00 UTC = 1 Des 2026 01:00 WIB
    const months = recentMonths(3, new Date('2026-11-30T18:00:00Z'))
    expect(months.map((m) => m.value)).toEqual(['2026-12', '2026-11', '2026-10'])
    expect(months[0]!.label.toLowerCase()).toContain('desember 2026')
  })

  it('shortens long references only', () => {
    expect(shortReference('INV-2026-0001')).toBe('INV-2026-0001')
    expect(shortReference('42d4f47f9589271935f41a193d10aa20')).toBe('42d4f47f…10aa20')
  })

  it('signs amounts by kind and formats time in WIB', () => {
    expect(signedAmount({ kind: 'payment', amount: '112000.00' })).toMatch(/^\+Rp/)
    expect(signedAmount({ kind: 'settlement', amount: '692000.00' })).toMatch(/^−Rp/)
    expect(formatTimeWib('2026-11-17T03:05:00Z')).toMatch(/^10[.:]05 WIB$/)
  })
})
