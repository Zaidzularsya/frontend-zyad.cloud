import type { ModerationTargetType } from '@/features/social-moderation/types'

export const REPORT_REASON_LABELS: Record<string, string> = {
  spam: 'Spam',
  gambling: 'Judi',
  pornography: 'Pornografi',
  sara: 'SARA',
  violence: 'Kekerasan',
  fraud: 'Penipuan',
  other: 'Lainnya',
}

export const TARGET_TYPE_LABELS: Record<ModerationTargetType, string> = {
  post: 'Postingan',
  comment: 'Komentar',
  user: 'Pengguna',
}

export const MODERATION_STATE_LABELS: Record<string, string> = {
  visible: 'Tampil',
  hidden_pending_review: 'Disembunyikan, menunggu tinjauan',
  removed: 'Dihapus moderator',
}

const ERROR_MESSAGES: Record<string, string> = {
  MODERATION_STATE_CONFLICT:
    'Konten sudah berada di status itu. Muat ulang untuk melihat status terbaru.',
  POST_DELETED_BY_AUTHOR:
    'Postingan ini dihapus oleh penulisnya sendiri, jadi tidak bisa dipulihkan.',
  QUARANTINE_NOT_READY: 'File masih dipindahkan ke karantina. Coba lagi beberapa saat lagi.',
  CANNOT_TARGET_SELF: 'Anda tidak bisa men-suspend akun Anda sendiri.',
  MODERATION_INVALID: 'Data tidak valid. Periksa alasan dan tanggal yang diisi.',
  QUOTA_INVALID: 'Kuota harus antara 0 dan 1 TiB.',
  REPORT_NOT_FOUND: 'Laporan tidak ditemukan atau sudah ditangani.',
  POST_NOT_FOUND: 'Postingan tidak ditemukan.',
  COMMENT_NOT_FOUND: 'Komentar tidak ditemukan.',
  USER_NOT_FOUND: 'Pengguna tidak ditemukan.',
  MEDIA_NOT_FOUND: 'File foto tidak ditemukan di penyimpanan.',
  SETTING_INVALID: 'Batas waktu edit harus 0 (tanpa batas) sampai 525600 menit.',
}

export function moderationErrorMessage(error: unknown, fallback: string): string {
  const data = (
    error as {
      response?: { data?: { code?: string; message?: string; error?: { code?: string } } }
    }
  )?.response?.data
  const code = data?.error?.code ?? data?.code
  if (code && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code]
  return fallback
}

export function reasonLabel(reason: string): string {
  return REPORT_REASON_LABELS[reason] ?? reason
}

export function parseTargetParam(raw: unknown): { type: ModerationTargetType; id: string } | null {
  if (typeof raw !== 'string') return null
  const [type, id] = raw.split(':')
  if (!id || (type !== 'post' && type !== 'comment' && type !== 'user')) return null
  return { type, id }
}
