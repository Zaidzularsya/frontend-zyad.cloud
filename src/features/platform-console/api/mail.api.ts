import { http } from '@/lib/http'

export type MailCategory = 'account' | 'billing' | 'support' | 'info'

/** Urutan baku kategori, sama dengan backend. */
export const MAIL_CATEGORIES: readonly MailCategory[] = ['account', 'billing', 'support', 'info']

export type MailSecurity = 'ssl' | 'starttls' | 'none'

export interface MailTransport {
  id: string
  name: string
  host: string
  port: number
  security: MailSecurity
  username: string
  has_password: boolean
  is_active: boolean
  last_test_at: string | null
  /** Kosong bila belum pernah diuji. */
  last_test_status: '' | 'ok' | 'failed'
  last_test_error: string
  updated_at: string
}

export interface MailTransportPayload {
  name: string
  host: string
  port: number
  security: MailSecurity
  username: string
  /** Saat mengubah, string kosong berarti password lama dipertahankan. */
  password: string
  is_active?: boolean
}

export interface MailSender {
  category: MailCategory
  from_email: string
  from_name: string
  reply_to_email: string
  reply_to_name: string
  transport_id: string
  is_active: boolean
  updated_at: string
}

export interface MailSenderSlot {
  category: MailCategory
  label: string
  sender: MailSender | null
  template_count: number
  effective_source: 'db' | 'env'
}

export interface MailSenderPayload {
  from_email: string
  from_name: string
  reply_to_email: string
  reply_to_name: string
  is_active: boolean
}

export interface MailTestResult {
  status: 'ok' | 'failed'
  message_id?: string
  error?: string
}

interface Envelope<T> {
  success: boolean
  message?: string
  data: T
}

const BASE = '/platform/mail'

export const mailApi = {
  async listTransports(): Promise<MailTransport[]> {
    const res = await http.get<Envelope<MailTransport[]>>(`${BASE}/transports`)
    return res.data.data
  },
  async createTransport(payload: MailTransportPayload): Promise<MailTransport> {
    const res = await http.post<Envelope<MailTransport>>(`${BASE}/transports`, payload)
    return res.data.data
  },
  async updateTransport(id: string, payload: MailTransportPayload): Promise<MailTransport> {
    const res = await http.put<Envelope<MailTransport>>(`${BASE}/transports/${id}`, payload)
    return res.data.data
  },
  async testTransport(id: string, to?: string, fromEmail?: string): Promise<MailTestResult> {
    const body: Record<string, string> = {}
    if (to) body.to = to
    if (fromEmail) body.from_email = fromEmail
    const res = await http.post<Envelope<MailTestResult>>(`${BASE}/transports/${id}/test`, body)
    return res.data.data
  },
  async listSenders(): Promise<MailSenderSlot[]> {
    const res = await http.get<Envelope<MailSenderSlot[]>>(`${BASE}/senders`)
    return res.data.data
  },
  async saveSender(category: MailCategory, payload: MailSenderPayload): Promise<MailSender> {
    const res = await http.put<Envelope<MailSender>>(`${BASE}/senders/${category}`, payload)
    return res.data.data
  },
  async testSender(category: MailCategory, to?: string): Promise<MailTestResult> {
    const res = await http.post<Envelope<MailTestResult>>(
      `${BASE}/senders/${category}/test`,
      to ? { to } : {},
    )
    return res.data.data
  },
}
