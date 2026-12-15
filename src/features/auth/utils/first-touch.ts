export interface FirstTouch {
  code: string
  channel: string
  post_id: string
  first_seen_at: string
}

const COOKIE_NAME = 'zy_ref'

/**
 * Membaca cookie atribusi first-touch `zy_ref` yang di-set backend saat pengunjung membuka
 * halaman share: base64url tanpa padding dari JSON {code, channel, post_id, first_seen_at}.
 * Cookie rusak atau tidak lengkap dianggap tidak ada.
 */
export function readFirstTouch(): FirstTouch | null {
  try {
    const entry = document.cookie.split('; ').find((c) => c.startsWith(`${COOKIE_NAME}=`))
    if (!entry) return null
    const raw = entry.slice(COOKIE_NAME.length + 1)

    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/')
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4)
    const bytes = Uint8Array.from(atob(padded), (ch) => ch.charCodeAt(0))
    const data: unknown = JSON.parse(new TextDecoder().decode(bytes))
    if (typeof data !== 'object' || data === null) return null

    const { code, channel, post_id, first_seen_at } = data as Record<string, unknown>
    if (
      typeof code !== 'string' ||
      !code ||
      typeof channel !== 'string' ||
      typeof post_id !== 'string' ||
      typeof first_seen_at !== 'string'
    ) {
      return null
    }
    return { code, channel, post_id, first_seen_at }
  } catch {
    return null
  }
}
