import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const saveSender = vi.hoisted(() => vi.fn())

vi.mock('../api/mail.api', async (orig) => ({
  ...(await orig<typeof import('../api/mail.api')>()),
  mailApi: { saveSender },
}))

import type { MailSenderSlot } from '../api/mail.api'
import MailSenderModal from './MailSenderModal.vue'

const SLOT: MailSenderSlot = {
  category: 'billing',
  label: 'Tagihan',
  template_count: 2,
  effective_source: 'db',
  sender: {
    category: 'billing',
    from_email: 'tagihan@example.test',
    from_name: 'Zyad Tagihan',
    reply_to_email: 'finance@example.test',
    reply_to_name: 'Finance',
    transport_id: 't1',
    is_active: true,
    updated_at: '2026-12-16T10:00:00Z',
  },
}
const EMPTY: MailSenderSlot = { ...SLOT, sender: null }

const FROM_HELP =
  'Domain harus sudah diverifikasi di penyedia SMTP (SPF/DKIM), jika tidak email bisa masuk spam atau ditolak.'
const REPLY_HELP =
  'Alamat ini harus bisa menerima email (mis. sudah diteruskan lewat Cloudflare Email Routing). Balasan pelanggan dikirim ke sini.'

let wrapper: VueWrapper | null = null

async function mountModal(slot: MailSenderSlot = SLOT) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(MailSenderModal, {
    attachTo: document.body,
    props: { open: true, senderSlot: slot },
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return wrapper
}

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
async function type(id: string, value: string) {
  const input = el<HTMLInputElement>(id)
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}
async function submit() {
  document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}
function reject(status: number, data: unknown) {
  return Object.assign(new Error('x'), { response: { status, data } })
}
const bodyText = () => document.body.textContent ?? ''

describe('MailSenderModal', () => {
  beforeEach(() => {
    saveSender.mockReset()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('prefills existing sender and saves payload', async () => {
    saveSender.mockResolvedValue(SLOT.sender)
    const w = await mountModal()
    expect(bodyText()).toContain('Ubah pengirim · Tagihan')
    expect(el<HTMLInputElement>('ms-from-email').value).toBe('tagihan@example.test')
    await submit()
    expect(saveSender).toHaveBeenCalledWith('billing', {
      from_email: 'tagihan@example.test',
      from_name: 'Zyad Tagihan',
      reply_to_email: 'finance@example.test',
      reply_to_name: 'Finance',
      is_active: true,
    })
    expect(w.emitted('saved')).toHaveLength(1)
  })

  it('uses create title when no sender yet', async () => {
    await mountModal(EMPTY)
    expect(bodyText()).toContain('Atur pengirim · Tagihan')
    expect(document.getElementById('ms-preview')).toBeNull()
  })

  it('live preview reflects inputs', async () => {
    await mountModal()
    expect(el('ms-preview').textContent).toContain(
      'Penerima akan melihat: Zyad Tagihan <tagihan@example.test>. Tombol Balas akan menuju finance@example.test.',
    )
    await type('ms-from-name', 'Baru')
    expect(el('ms-preview').textContent).toContain(
      'Penerima akan melihat: Baru <tagihan@example.test>.',
    )
  })

  it('preview falls back to from address when reply-to empty', async () => {
    await mountModal()
    await type('ms-reply-email', '')
    expect(el('ms-preview').textContent).toContain('Tombol Balas akan menuju tagihan@example.test.')
  })

  it('renders both help texts verbatim', async () => {
    await mountModal()
    expect(bodyText()).toContain(FROM_HELP)
    expect(bodyText()).toContain(REPLY_HELP)
  })

  it('transport required conflict offers SMTP setup', async () => {
    saveSender.mockRejectedValue(
      reject(409, {
        code: 'MAIL_TRANSPORT_REQUIRED',
        message: 'Tambahkan server SMTP aktif terlebih dahulu',
      }),
    )
    const w = await mountModal()
    await submit()
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      'Tambahkan server SMTP aktif terlebih dahulu',
    )
    const btn = [...document.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Atur server SMTP',
    )!
    btn.click()
    await flushPromises()
    expect(w.emitted('need-transport')).toHaveLength(1)
    expect(w.emitted('saved')).toBeUndefined()
  })

  it('maps from_email field error', async () => {
    saveSender.mockRejectedValue(
      reject(422, {
        code: 'MAIL_VALIDATION_FAILED',
        data: { fields: [{ field: 'from_email', message: 'format email tidak valid' }] },
      }),
    )
    await mountModal()
    await submit()
    expect(el('ms-from-email-error').textContent).toContain('format email tidak valid')
    expect(el('ms-from-email').getAttribute('aria-describedby')).toContain('ms-from-email-error')
  })

  it('focuses the first field on open', async () => {
    await mountModal()
    expect(document.activeElement).toBe(el('ms-from-name'))
  })

  it('shows ellipsis progress label while saving', async () => {
    let resolve!: (v: unknown) => void
    saveSender.mockReturnValue(new Promise((r) => (resolve = r)))
    await mountModal()
    await submit()
    const btn = [...document.querySelectorAll('button')].find((b) => b.type === 'submit')!
    expect(btn.textContent).toContain('Menyimpan…')
    resolve(SLOT.sender)
    await flushPromises()
  })
})
