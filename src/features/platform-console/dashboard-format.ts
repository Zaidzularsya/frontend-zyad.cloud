import { formatCurrency } from '@/lib/utils'

export type Greeting = 'Selamat pagi' | 'Selamat siang' | 'Selamat sore' | 'Selamat malam'

const TZ = 'Asia/Jakarta'

function jakartaParts(now: Date, options: Intl.DateTimeFormatOptions) {
  const parts = new Intl.DateTimeFormat('id-ID', { timeZone: TZ, ...options }).formatToParts(now)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? ''
  return get
}

/** Tanggal WIB sebagai YYYY-MM-DD. */
function jakartaIsoDate(now: Date): string {
  const get = jakartaParts(now, { year: 'numeric', month: '2-digit', day: '2-digit' })
  return `${get('year')}-${get('month')}-${get('day')}`
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + deltaDays)
  return d.toISOString().slice(0, 10)
}

export function greetingFor(now: Date): Greeting {
  const get = jakartaParts(now, { hour: '2-digit', hourCycle: 'h23' })
  const hour = Number(get('hour'))
  if (hour >= 4 && hour <= 10) return 'Selamat pagi'
  if (hour >= 11 && hour <= 14) return 'Selamat siang'
  if (hour >= 15 && hour <= 17) return 'Selamat sore'
  return 'Selamat malam'
}

export function formatDashboardDate(now: Date): string {
  const get = jakartaParts(now, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  return `${get('weekday')}, ${get('day')} ${get('month')} ${get('year')}`
}

export function jakartaDateRange(now: Date, days: number): { from: string; to: string } {
  const to = jakartaIsoDate(now)
  return { from: shiftIsoDate(to, -(days - 1)), to }
}

export function cappedCount(count: number, cap: number): string {
  return count >= cap ? `${cap}+` : String(count)
}

export function countRecentSince(isoDates: string[], now: Date, days: number): number {
  const threshold = now.getTime() - days * 24 * 3600 * 1000
  return isoDates.filter((d) => new Date(d).getTime() >= threshold).length
}

export function countDueWithin(
  items: { bill_on: string; amount: string }[],
  now: Date,
  days: number,
): { count: number; total: number } {
  const limit = shiftIsoDate(jakartaIsoDate(now), days)
  let count = 0
  let total = 0
  for (const item of items) {
    if (item.bill_on < limit) {
      count += 1
      total += Number(item.amount)
    }
  }
  return { count, total }
}

export type ActionKey = 'moderation' | 'failed-invoices' | 'payout-pending' | 'failed-notifications'

export interface ActionSource {
  key: ActionKey
  count: number | null
  status: 'loading' | 'error' | 'ready'
  capped?: number
  /** pending id bila data contoh */
  sample?: string
}

export interface ActionItem {
  key: ActionKey
  text: string
  actionLabel: string
  destination: string
  status: 'loading' | 'error' | 'ready'
  sample?: string
}

const ACTION_ORDER: ActionKey[] = [
  'moderation',
  'failed-invoices',
  'payout-pending',
  'failed-notifications',
]

const ACTION_META: Record<
  ActionKey,
  { label: string; text: (n: string) => string; actionLabel: string; destination: string }
> = {
  moderation: {
    label: 'Laporan konten',
    text: (n) => `${n} laporan konten menunggu ditinjau`,
    actionLabel: 'Tinjau laporan',
    destination: 'Moderasi Konten',
  },
  'failed-invoices': {
    label: 'Invoice gagal terkirim',
    text: (n) => `${n} invoice gagal terkirim`,
    actionLabel: 'Lihat invoice',
    destination: 'Invoice',
  },
  'payout-pending': {
    label: 'Rekening tenant',
    text: (n) => `${n} rekening tenant menunggu verifikasi`,
    actionLabel: 'Verifikasi rekening',
    destination: 'Dana Tenant',
  },
  'failed-notifications': {
    label: 'Pengiriman sistem gagal',
    text: (n) => `${n} email atau WhatsApp sistem gagal (7 hari)`,
    actionLabel: 'Lihat riwayat',
    destination: 'Riwayat Pengiriman',
  },
}

export function buildActionItems(sources: ActionSource[]): {
  items: ActionItem[]
  allClear: boolean
} {
  const items: ActionItem[] = []
  for (const key of ACTION_ORDER) {
    const source = sources.find((s) => s.key === key)
    if (!source) continue
    const meta = ACTION_META[key]
    // Sumber 'ready' tanpa angka diperlakukan memuat, bukan 0.
    const status = source.status === 'ready' && source.count === null ? 'loading' : source.status
    if (status === 'ready') {
      const count = source.count ?? 0
      if (count <= 0) continue
      items.push({
        key,
        text: meta.text(cappedCount(count, source.capped ?? Infinity)),
        actionLabel: meta.actionLabel,
        destination: meta.destination,
        status: 'ready',
        ...(source.sample ? { sample: source.sample } : {}),
      })
    } else {
      items.push({
        key,
        text: meta.label,
        actionLabel: meta.actionLabel,
        destination: meta.destination,
        status,
        ...(source.sample ? { sample: source.sample } : {}),
      })
    }
  }
  const allClear = sources.length > 0 && sources.every((s) => s.status === 'ready' && s.count === 0)
  return { items, allClear }
}

function compactDecimal(n: number): string {
  return n.toLocaleString('id-ID', { maximumFractionDigits: 1 })
}

/** Sumbu Y diringkas (Rp 42 jt) agar tidak melebar di layar kecil; desimal id-ID memakai koma. */
export function compactRupiah(value: number): string {
  if (value >= 1_000_000_000) return `Rp ${compactDecimal(value / 1e9)} M`
  if (value >= 1_000_000) return `Rp ${compactDecimal(value / 1e6)} jt`
  return formatCurrency(value)
}
