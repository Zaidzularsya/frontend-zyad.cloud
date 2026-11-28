import { describe, expect, it } from 'vitest'

import { nextMonthlyReset } from './quota-reset'

describe('nextMonthlyReset', () => {
  it('returns the 1st of next month in WIB with days left', () => {
    expect(nextMonthlyReset(new Date('2026-11-25T03:00:00Z'))).toEqual({
      date: '2026-12-01',
      daysLeft: 6,
    })
  })

  it('uses the Jakarta calendar day across the UTC boundary and year end', () => {
    // 2026-11-30T18:00Z = 1 Des 01:00 WIB
    expect(nextMonthlyReset(new Date('2026-11-30T18:00:00Z'))).toEqual({
      date: '2027-01-01',
      daysLeft: 31,
    })
  })
})
