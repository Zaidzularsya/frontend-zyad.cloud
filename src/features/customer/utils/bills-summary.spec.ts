import { describe, expect, it } from 'vitest'

import type { SubscriptionInvoice } from '@/features/customer/api/self-serve.api'

import { billCategory, isOverdue, summarizeBills, todayInJakarta } from './bills-summary'

const inv = (
  number: string,
  status: string,
  total: string,
  due_date: string,
): SubscriptionInvoice => ({
  number,
  status,
  total,
  period_label: '',
  due_date,
  url: `u/${number}`,
})

const list = [
  inv('A', 'issued', '150000', '2026-11-30'),
  inv('B', 'issued', 'abc', ''),
  inv('C', 'paid', '99000', '2026-11-01'),
]

describe('billCategory', () => {
  it('maps statuses', () => {
    expect(billCategory('issued')).toBe('unpaid')
    expect(billCategory('overdue')).toBe('unpaid')
    expect(billCategory('paid')).toBe('paid')
    expect(billCategory('void')).toBe('void')
    expect(billCategory('mystery')).toBe('unpaid')
  })
})

describe('isOverdue', () => {
  it('uses due_date for payable invoices', () => {
    expect(isOverdue(inv('A', 'issued', '1', '2026-11-30'), '2026-12-01')).toBe(true)
    expect(isOverdue(inv('A', 'issued', '1', '2026-11-30'), '2026-11-30')).toBe(false)
    expect(isOverdue(inv('B', 'issued', '1', ''), '2030-01-01')).toBe(false)
    expect(isOverdue(inv('C', 'paid', '1', '2026-01-01'), '2026-12-01')).toBe(false)
  })
  it('treats explicit overdue status as overdue, with or without due_date', () => {
    expect(isOverdue(inv('D', 'overdue', '1', ''), '2026-11-01')).toBe(true)
    expect(isOverdue(inv('D', 'overdue', '1', '2026-12-31'), '2026-11-01')).toBe(true)
  })
})

describe('summarizeBills', () => {
  it('summarizes before due date', () => {
    const s = summarizeBills(list, '2026-11-25')
    expect(s.unpaidTotal).toBe(150000)
    expect(s.unpaidCount).toBe(2)
    expect(s.nextDue?.number).toBe('A')
    expect(s.paidCount).toBe(1)
    expect(s.overdue).toEqual([])
  })
  it('lists overdue invoices after due date', () => {
    const s = summarizeBills(list, '2026-12-01')
    expect(s.overdue.map((i) => i.number)).toEqual(['A'])
  })
  it('has no nextDue when nothing payable has a date', () => {
    expect(summarizeBills([inv('B', 'issued', '1', '')], '2026-11-25').nextDue).toBeNull()
  })
})

describe('todayInJakarta', () => {
  it('uses WIB calendar day', () => {
    expect(todayInJakarta(new Date('2026-11-25T18:00:00Z'))).toBe('2026-11-26')
    expect(todayInJakarta(new Date('2026-11-25T16:59:00Z'))).toBe('2026-11-25')
  })
})
