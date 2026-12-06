import { formatRupiah } from '@/features/crm/quotations/utils/quotation-editor'
import type { EntryFilterParams, SettlementEntry } from '@/features/settlement/api/settlement.api'
import type { EntryKind } from '@/features/settlement/utils/settlement'

const WIB = 'Asia/Jakarta'
const WIB_OFFSET_MS = 7 * 3600 * 1000

/** Nilai filter riwayat transaksi di UI. month: 'YYYY-MM' atau '' (semua). */
export interface EntryFilters {
  kind: EntryKind | ''
  month: string
  search: string
}

export const emptyEntryFilters = (): EntryFilters => ({ kind: '', month: '', search: '' })

export function hasActiveFilters(f: EntryFilters): boolean {
  return f.kind !== '' || f.month !== '' || f.search.trim() !== ''
}

/** 'YYYY-MM' -> tanggal pertama dan terakhir bulan itu (inklusif), format YYYY-MM-DD. */
export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number) as [number, number]
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const mm = String(m).padStart(2, '0')
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, '0')}` }
}

/** Parameter API dari filter UI; field kosong tidak dikirim. */
export function toFilterParams(f: EntryFilters): EntryFilterParams {
  const params: EntryFilterParams = {}
  if (f.kind) params.kind = f.kind
  if (f.month) Object.assign(params, monthRange(f.month))
  const search = f.search.trim()
  if (search) params.search = search
  return params
}

/** Bulan WIB terbaru lebih dulu, termasuk bulan berjalan. */
export function recentMonths(
  count: number,
  now: Date = new Date(),
): { value: string; label: string }[] {
  const wib = new Date(now.getTime() + WIB_OFFSET_MS)
  const fmt = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth() - i, 1))
    const value = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    return { value, label: fmt.format(d) }
  })
}

/** Referensi panjang (mis. id DOKU) diringkas agar kolom tabel tetap rapi; teks lengkap di title/detail. */
export function shortReference(ref: string): string {
  return ref.length <= 18 ? ref : `${ref.slice(0, 8)}…${ref.slice(-6)}`
}

/** Jumlah bertanda dari sudut pandang saldo: pembayaran +, setoran −, penyesuaian apa adanya. */
export function signedAmount(e: Pick<SettlementEntry, 'kind' | 'amount'>): string {
  if (e.kind === 'payment') return `+${formatRupiah(e.amount)}`
  if (e.kind === 'settlement') return `−${formatRupiah(e.amount)}`
  return formatRupiah(e.amount)
}

export function formatDateWib(value: string): string {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: WIB }).format(
    new Date(value),
  )
}

export function formatTimeWib(value: string): string {
  return `${new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: WIB }).format(new Date(value))} WIB`
}
