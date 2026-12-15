import type { SubscriptionInvoice } from '@/features/customer/api/self-serve.api'
import { isPayable } from '@/features/customer/utils/subscription-view'

export type BillFilter = 'all' | 'unpaid' | 'paid' | 'void'

export function billCategory(status: string): Exclude<BillFilter, 'all'> {
  if (isPayable(status)) return 'unpaid'
  if (status === 'paid') return 'paid'
  if (status === 'void' || status === 'cancelled' || status === 'written_off') return 'void'
  return 'unpaid'
}

/** `today` = YYYY-MM-DD (WIB). Status `overdue` dari backend selalu dianggap terlambat. */
export function isOverdue(inv: SubscriptionInvoice, today: string): boolean {
  if (inv.status === 'overdue') return true
  return isPayable(inv.status) && inv.due_date !== '' && inv.due_date < today
}

export interface BillsSummary {
  unpaidTotal: number
  unpaidCount: number
  nextDue: SubscriptionInvoice | null
  paidCount: number
  overdue: SubscriptionInvoice[]
}

export function summarizeBills(invoices: SubscriptionInvoice[], today: string): BillsSummary {
  let unpaidTotal = 0
  let unpaidCount = 0
  let paidCount = 0
  let nextDue: SubscriptionInvoice | null = null
  const overdue: SubscriptionInvoice[] = []
  for (const inv of invoices) {
    const category = billCategory(inv.status)
    if (category === 'paid') paidCount++
    if (category !== 'unpaid') continue
    unpaidCount++
    const amount = Number(inv.total)
    if (!Number.isNaN(amount)) unpaidTotal += amount
    if (inv.due_date && (!nextDue || inv.due_date < nextDue.due_date)) nextDue = inv
    if (isOverdue(inv, today)) overdue.push(inv)
  }
  return { unpaidTotal, unpaidCount, nextDue, paidCount, overdue }
}

export function todayInJakarta(now: Date = new Date()): string {
  // en-CA menghasilkan format YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}
