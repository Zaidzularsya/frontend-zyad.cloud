import type { IsolationMode } from '@/features/mikrotik/types'
import { cappedCount } from '@/features/platform-console/dashboard-format'

export type TenantActionKey =
  | 'mikrotik-pending-restore'
  | 'mikrotik-failed-tasks'
  | 'mikrotik-unhealthy-routers'
  | 'workspace-open-bills'
  | 'customer-overdue-invoices'
  | 'customer-failed-invoices'
  | 'new-submissions'
  | 'storage-near-limit'

export interface TenantActionSource {
  key: TenantActionKey
  count: number | null
  status: 'loading' | 'error' | 'ready'
  capped?: number
  /** Detail tambahan (mis. menit pemulihan tertunda atau persentase penyimpanan). */
  detail?: string
}

export interface TenantActionItem {
  key: TenantActionKey
  text: string
  actionLabel: string
  destination: string
  status: 'loading' | 'error' | 'ready'
  severity: 'critical' | 'warning'
}

const TENANT_ACTION_ORDER: TenantActionKey[] = [
  'mikrotik-pending-restore',
  'mikrotik-failed-tasks',
  'mikrotik-unhealthy-routers',
  'workspace-open-bills',
  'customer-overdue-invoices',
  'customer-failed-invoices',
  'new-submissions',
  'storage-near-limit',
]

const TENANT_ACTION_META: Record<
  TenantActionKey,
  {
    label: string
    text: (n: string, detail?: string) => string
    actionLabel: string
    destination: string
    severity: 'critical' | 'warning'
  }
> = {
  'mikrotik-pending-restore': {
    label: 'Pemulihan isolir',
    text: (_n, detail) =>
      detail
        ? `Pemulihan isolir tertunda (${detail}): pelanggan sudah bayar tetapi belum dibuka`
        : 'Pemulihan isolir tertunda: pelanggan sudah bayar tetapi belum dibuka',
    actionLabel: 'Buka Isolir',
    destination: 'Jaringan · Isolir',
    severity: 'critical',
  },
  'mikrotik-failed-tasks': {
    label: 'Tugas isolir gagal',
    text: (n) => `${n} tugas isolir gagal dieksekusi`,
    actionLabel: 'Tinjau tugas',
    destination: 'Jaringan · Isolir',
    severity: 'critical',
  },
  'mikrotik-unhealthy-routers': {
    label: 'Status router MikroTik',
    text: (n) => `${n} router MikroTik tidak terhubung atau gagal dicek`,
    actionLabel: 'Periksa router',
    destination: 'Jaringan · Router',
    severity: 'warning',
  },
  'workspace-open-bills': {
    label: 'Tagihan langganan',
    text: (n) => `${n} tagihan langganan workspace belum dibayar`,
    actionLabel: 'Lihat tagihan',
    destination: 'Langganan',
    severity: 'warning',
  },
  'customer-overdue-invoices': {
    label: 'Invoice menunggak',
    text: (n) => `${n} invoice pelanggan melewati jatuh tempo`,
    actionLabel: 'Lihat invoice',
    destination: 'Penagihan · Invoice',
    severity: 'warning',
  },
  'customer-failed-invoices': {
    label: 'Invoice gagal terkirim',
    text: (n) => `${n} invoice pelanggan gagal terkirim`,
    actionLabel: 'Coba kirim',
    destination: 'Penagihan · Invoice',
    severity: 'warning',
  },
  'new-submissions': {
    label: 'Kiriman formulir',
    text: (n) => `${n} kiriman formulir baru menunggu ditinjau`,
    actionLabel: 'Tinjau formulir',
    destination: 'Situs & File · Kiriman Formulir',
    severity: 'warning',
  },
  'storage-near-limit': {
    label: 'Kapasitas penyimpanan',
    text: (_n, detail) =>
      detail
        ? `Penyimpanan workspace hampir penuh (${detail})`
        : 'Penyimpanan workspace hampir penuh',
    actionLabel: 'Kelola file',
    destination: 'Situs & File · File & Media',
    severity: 'warning',
  },
}

export function buildTenantActionItems(sources: TenantActionSource[]): {
  items: TenantActionItem[]
  allClear: boolean
} {
  const items: TenantActionItem[] = []
  for (const key of TENANT_ACTION_ORDER) {
    const source = sources.find((s) => s.key === key)
    if (!source) continue
    const meta = TENANT_ACTION_META[key]
    const status = source.status === 'ready' && source.count === null ? 'loading' : source.status
    if (status === 'ready') {
      const count = source.count ?? 0
      if (count <= 0) continue
      items.push({
        key,
        text: meta.text(cappedCount(count, source.capped ?? Infinity), source.detail),
        actionLabel: meta.actionLabel,
        destination: meta.destination,
        status: 'ready',
        severity: meta.severity,
      })
    } else {
      items.push({
        key,
        text: meta.label,
        actionLabel: meta.actionLabel,
        destination: meta.destination,
        status,
        severity: meta.severity,
      })
    }
  }
  const allClear = sources.length > 0 && sources.every((s) => s.status === 'ready' && s.count === 0)
  return { items, allClear }
}

export function isolationModeLabel(mode: IsolationMode | string | undefined): string {
  if (mode === 'simulation') return 'Simulasi'
  if (mode === 'pilot') return 'Pilot'
  if (mode === 'active') return 'Aktif'
  if (mode === 'paused') return 'Dijeda'
  return 'Belum diatur'
}

export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let idx = 0
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024
    idx += 1
  }
  const decimals = idx === 0 ? 0 : value >= 10 ? 1 : 2
  return `${value.toLocaleString('id-ID', { maximumFractionDigits: decimals })} ${units[idx]}`
}
