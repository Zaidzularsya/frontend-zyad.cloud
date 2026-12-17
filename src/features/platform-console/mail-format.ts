import type { NotificationLogResponse } from '@/features/notifications/api/notifications.api'

import type { MailCategory } from './api/mail.api'

export const MAIL_CATEGORY_LABELS: Record<MailCategory, string> = {
  account: 'Akun & keamanan',
  billing: 'Tagihan',
  support: 'Dukungan & operasional',
  info: 'Info & pengumuman',
}

export function senderDisplay(name: string, email: string): string {
  const n = name.trim()
  return n ? `${n} <${email}>` : email
}

interface ErrorShape {
  response?: {
    status?: number
    data?: { message?: string; data?: { fields?: Array<{ field: string; message: string }> } }
  }
}

function asErrorShape(err: unknown): ErrorShape {
  return typeof err === 'object' && err !== null ? (err as ErrorShape) : {}
}

/** Pesan per field dari 422 MAIL_VALIDATION_FAILED; selain itu objek kosong. */
export function mailFieldErrors(err: unknown): Record<string, string> {
  const fields = asErrorShape(err).response?.data?.data?.fields
  const out: Record<string, string> = {}
  if (!Array.isArray(fields)) return out
  for (const f of fields) {
    if (f && typeof f.field === 'string' && !(f.field in out)) out[f.field] = f.message
  }
  return out
}

export function mailApiErrorMessage(err: unknown): string {
  const res = asErrorShape(err).response
  if (res?.status === 429) return 'Terlalu banyak uji. Coba lagi dalam beberapa menit.'
  const msg = res?.data?.message
  return typeof msg === 'string' && msg.trim() ? msg : 'Terjadi kesalahan. Coba lagi.'
}

const TIMEOUT_MSG =
  'Server tidak merespons. Periksa port dan jenis keamanan (465 = SSL, 587 = STARTTLS).'

// Urutan penting: pola pertama yang cocok menang. "auth" dicocokkan sebagai kata utuh
// agar "unknown authority" (error x509) tidak salah dianggap gagal login.
const MAIL_ERROR_RULES: Array<[RegExp, string]> = [
  [
    /kredensial tidak bisa dibaca/,
    'Password tersimpan tidak bisa dibaca. Simpan ulang password server SMTP.',
  ],
  [
    /atur pengirim kategori/,
    'Isi username berupa alamat email atau atur pengirim kategori dulu sebelum uji.',
  ],
  [/gagal mengirim email uji/, 'Gagal mengirim email uji.'],
  [/bukan alamat publik/, 'Host SMTP ditolak karena bukan alamat publik.'],
  [/no such host/, 'Host SMTP tidak ditemukan. Periksa penulisan host.'],
  [/connection refused/, 'Koneksi ditolak server. Periksa host dan port.'],
  [/timeout|deadline exceeded/, TIMEOUT_MSG],
  [/\b535\b|authentication|\bauth\b/, 'Login SMTP gagal. Periksa username dan password.'],
  [/x509|certificate/, 'Sertifikat TLS server tidak valid.'],
  [
    /\b550\b|\b553\b|sender/,
    'Server menolak alamat pengirim. Pastikan domain pengirim sudah diverifikasi di penyedia SMTP.',
  ],
]

/** Memetakan error mentah SMTP ke kalimat ramah (PB-07). Teks mentah tidak ditampilkan di sini. */
export function mailErrorMessage(raw: string): string {
  const s = raw.toLowerCase()
  for (const [re, msg] of MAIL_ERROR_RULES) if (re.test(s)) return msg
  return 'Server SMTP menolak pengiriman.'
}

export interface LogSenderInfo {
  from: string
  source: 'Pengaturan' | 'Bawaan server'
}

/** Pengirim email dari provider_response; null untuk non-email atau log lama tanpa sender_source. */
export function logSenderInfo(log: NotificationLogResponse): LogSenderInfo | null {
  if (log.channel !== 'email') return null
  const pr = log.provider_response
  const src = pr?.sender_source
  if (src !== 'db' && src !== 'env') return null
  const from = typeof pr?.from_email === 'string' ? pr.from_email.trim() : ''
  return {
    from: from || '-',
    source: src === 'db' ? 'Pengaturan' : 'Bawaan server',
  }
}
