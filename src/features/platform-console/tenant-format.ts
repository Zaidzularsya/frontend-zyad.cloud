import type { Tone } from '@/components/ui/tone'

export const STATUS_OPTIONS = [
  { value: '', label: 'Semua status' },
  { value: 'active', label: 'Aktif' },
  { value: 'pending', label: 'Menunggu' },
  { value: 'provisioning', label: 'Disiapkan' },
  { value: 'suspended', label: 'Ditangguhkan' },
  { value: 'disabled', label: 'Nonaktif' },
  { value: 'archived', label: 'Diarsipkan' },
]

export const STATUS_TONE: Record<string, Tone> = {
  active: 'success',
  pending: 'warning',
  provisioning: 'info',
  provisioning_failed: 'danger',
  suspended: 'warning',
  disabled: 'neutral',
  archived: 'neutral',
}

export function statusLabel(status: string): string {
  if (status === 'provisioning_failed') return 'Gagal disiapkan'
  return STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status
}

export function typeLabel(type: string): string {
  return type === 'platform' ? 'Org platform' : 'Tenant'
}

export function nextStatusAction(
  status: string,
  type: string,
): { target: 'suspended' | 'active'; label: 'Tangguhkan' | 'Aktifkan kembali' } | null {
  if (type === 'platform') return null
  if (status === 'active') return { target: 'suspended', label: 'Tangguhkan' }
  if (status === 'suspended' || status === 'disabled') {
    return { target: 'active', label: 'Aktifkan kembali' }
  }
  return null
}

export function canProvision(status: string): boolean {
  return status === 'pending' || status === 'provisioning_failed'
}

interface ErrorShape {
  response?: { status?: number; data?: { code?: string; message?: string } }
}

export function tenantApiErrorMessage(error: unknown): string {
  const res = (typeof error === 'object' && error !== null ? (error as ErrorShape) : {}).response
  if (res?.status === 409 && res.data?.code === 'ORGANIZATION_STATUS_STALE') {
    return 'Status tenant sudah berubah. Muat ulang lalu coba lagi.'
  }
  if (res?.status === 403) return 'Anda tidak punya izin untuk tindakan ini.'
  if (res?.status === 404) return 'Tenant tidak ditemukan.'
  // Pesan server hanya dipakai untuk kesalahan validasi; 5xx berisi pesan internal berbahasa Inggris.
  if (res?.status === 400 || res?.status === 422) {
    const msg = res.data?.message
    if (typeof msg === 'string' && msg.trim()) return msg
  }
  return 'Terjadi kesalahan. Coba lagi.'
}

export function healthLabel(status: string): string {
  if (status === 'healthy' || status === 'ok') return 'Sehat'
  if (status === 'degraded') return 'Perlu perhatian'
  return status
}

const HEALTH_ISSUE_LABELS: Record<string, string> = {
  'data placement is not available': 'Lokasi data belum tersedia',
  'active organization owner is missing': 'Belum ada pemilik aktif',
  'organization is not active': 'Tenant tidak aktif',
  'one or more domains failed verification': 'Ada domain yang gagal diverifikasi',
  'one or more domains failed SSL provisioning': 'Ada domain yang gagal mendapatkan SSL',
}

export function healthIssueLabel(issue: string): string {
  return HEALTH_ISSUE_LABELS[issue] ?? issue
}
