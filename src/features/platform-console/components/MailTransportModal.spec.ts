import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const createTransport = vi.hoisted(() => vi.fn())
const updateTransport = vi.hoisted(() => vi.fn())

vi.mock('../api/mail.api', async (orig) => ({
  ...(await orig<typeof import('../api/mail.api')>()),
  mailApi: { createTransport, updateTransport },
}))

import { useToast } from '@/components/ui/toast'
import type { MailTransport } from '../api/mail.api'
import MailTransportModal from './MailTransportModal.vue'

const TRANSPORT: MailTransport = {
  id: 't1',
  name: 'Sumopod',
  host: 'smtp.example.test',
  port: 465,
  security: 'ssl',
  username: 'noreply@example.test',
  has_password: true,
  is_active: true,
  last_test_at: null,
  last_test_status: '',
  last_test_error: '',
  updated_at: '2026-12-16T10:00:00Z',
}

const MISMATCH =
  'Port 465 biasanya memakai SSL, port 587 memakai STARTTLS. Kombinasi ini bisa membuat koneksi gagal.'

let wrapper: VueWrapper | null = null

async function mountModal(transport: MailTransport | null = null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(MailTransportModal, {
    attachTo: document.body,
    props: { open: true, transport },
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
async function pick(id: string, value: string) {
  const sel = el<HTMLSelectElement>(id)
  sel.value = value
  sel.dispatchEvent(new Event('change'))
  await flushPromises()
}
async function submit() {
  document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}
function reject(status: number, data: unknown) {
  return Object.assign(new Error('x'), { response: { status, data } })
}

describe('MailTransportModal', () => {
  beforeEach(() => {
    createTransport.mockReset()
    updateTransport.mockReset()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('create sends full payload and emits saved', async () => {
    createTransport.mockResolvedValue({ ...TRANSPORT, id: 'new' })
    const w = await mountModal()
    await type('mt-name', 'Sumopod')
    await type('mt-host', 'smtp.example.test')
    await type('mt-username', 'noreply@example.test')
    await type('mt-password', 'rahasia')
    await submit()
    expect(createTransport).toHaveBeenCalledWith({
      name: 'Sumopod',
      host: 'smtp.example.test',
      port: 465,
      security: 'ssl',
      username: 'noreply@example.test',
      password: 'rahasia',
      is_active: true,
    })
    expect(w.emitted('saved')![0]![0]).toMatchObject({ id: 'new' })
    expect(useToast().toasts.value.map((t) => t.message)).toContain('Server SMTP disimpan')
  })

  it('edit keeps stored password when field left empty', async () => {
    updateTransport.mockResolvedValue(TRANSPORT)
    await mountModal(TRANSPORT)
    expect(document.body.textContent).toContain('Tersimpan. Kosongkan bila tidak diubah.')
    expect(el<HTMLInputElement>('mt-password').value).toBe('')
    await submit()
    expect(updateTransport).toHaveBeenCalledWith('t1', expect.objectContaining({ password: '' }))
  })

  it('create requires password client-side', async () => {
    await mountModal()
    await type('mt-name', 'Sumopod')
    await type('mt-host', 'smtp.example.test')
    await type('mt-username', 'u')
    await submit()
    expect(document.body.textContent).toContain('wajib diisi')
    expect(createTransport).not.toHaveBeenCalled()
  })

  it('auto-selects security from port until user changes security', async () => {
    await mountModal()
    await pick('mt-port', '587')
    expect(el<HTMLSelectElement>('mt-security').value).toBe('starttls')
    await pick('mt-security', 'ssl')
    await pick('mt-port', '465')
    await pick('mt-port', '587')
    expect(el<HTMLSelectElement>('mt-security').value).toBe('ssl')
  })

  it('warns on port/security mismatch', async () => {
    await mountModal()
    expect(document.body.textContent).not.toContain(MISMATCH)
    await pick('mt-security', 'starttls')
    expect(document.body.textContent).toContain(MISMATCH)
  })

  it('maps 422 field errors under fields', async () => {
    createTransport.mockRejectedValue(
      reject(422, {
        code: 'MAIL_VALIDATION_FAILED',
        data: { fields: [{ field: 'port', message: 'Port tidak valid' }] },
      }),
    )
    await mountModal()
    await type('mt-name', 'a')
    await type('mt-host', 'smtp.example.test')
    await type('mt-username', 'u')
    await type('mt-password', 'p')
    await submit()
    const err = document.getElementById('mt-port-error')!
    expect(err.textContent).toContain('Port tidak valid')
    expect(el('mt-port').getAttribute('aria-describedby')).toContain('mt-port-error')
  })

  it('shows 409 backend message', async () => {
    createTransport.mockRejectedValue(
      reject(409, {
        code: 'MAIL_TRANSPORT_EXISTS',
        message: 'Server SMTP sudah ada, ubah yang sudah ada',
      }),
    )
    await mountModal()
    await type('mt-name', 'a')
    await type('mt-host', 'smtp.example.test')
    await type('mt-username', 'u')
    await type('mt-password', 'p')
    await submit()
    expect(document.querySelector('[role="alert"]')!.textContent).toContain(
      'Server SMTP sudah ada, ubah yang sudah ada',
    )
  })

  it('returns focus to the opener when closed without saving', async () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()
    const w = await mountModal()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(w.emitted('close')).toBeTruthy()
    await w.setProps({ open: false })
    await flushPromises()
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })

  it('does not refocus the opener after a successful save', async () => {
    createTransport.mockResolvedValue({ ...TRANSPORT, id: 'new' })
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()
    const focusSpy = vi.spyOn(opener, 'focus')
    const w = await mountModal()
    await type('mt-name', 'a')
    await type('mt-host', 'smtp.example.test')
    await type('mt-username', 'u')
    await type('mt-password', 'p')
    await submit()
    await w.setProps({ open: false })
    await flushPromises()
    expect(focusSpy).not.toHaveBeenCalled()
    opener.remove()
  })

  it('edit mode: changing port does not change security', async () => {
    await mountModal(TRANSPORT)
    await pick('mt-port', '587')
    expect(el<HTMLSelectElement>('mt-security').value).toBe('ssl')
  })

  it('shows 422 messages for fields without an input in the banner', async () => {
    createTransport.mockRejectedValue(
      reject(422, { data: { fields: [{ field: 'is_active', message: 'Status tidak valid' }] } }),
    )
    await mountModal()
    await type('mt-name', 'a')
    await type('mt-host', 'smtp.example.test')
    await type('mt-username', 'u')
    await type('mt-password', 'p')
    await submit()
    expect(document.querySelector('[role="alert"]')!.textContent).toContain('Status tidak valid')
  })

  it('focuses the first field on open', async () => {
    await mountModal()
    expect(document.activeElement).toBe(el('mt-name'))
  })

  it('create with security none and no credentials sends empty username and password', async () => {
    createTransport.mockResolvedValue({ ...TRANSPORT, id: 'new' })
    await mountModal()
    await type('mt-name', 'Lokal')
    await type('mt-host', 'smtp.example.test')
    await pick('mt-port', '25')
    await pick('mt-security', 'none')
    await submit()
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ security: 'none', username: '', password: '' }),
    )
  })

  it('create with a username still requires a password', async () => {
    await mountModal()
    await type('mt-name', 'a')
    await type('mt-host', 'smtp.example.test')
    await type('mt-username', 'u')
    await submit()
    expect(document.getElementById('mt-password-error')).not.toBeNull()
    expect(createTransport).not.toHaveBeenCalled()
  })

  it('clears the password when the modal closes', async () => {
    const w = await mountModal()
    await type('mt-password', 'rahasia')
    await w.setProps({ open: false })
    await w.setProps({ open: true })
    await flushPromises()
    expect(el<HTMLInputElement>('mt-password').value).toBe('')
  })

  it('ignores a second submit while saving and shows progress label', async () => {
    let resolve!: (v: unknown) => void
    createTransport.mockReturnValue(new Promise((r) => (resolve = r)))
    await mountModal()
    await type('mt-name', 'a')
    await type('mt-host', 'smtp.example.test')
    await type('mt-username', 'u')
    await type('mt-password', 'p')
    await submit()
    await submit()
    expect(createTransport).toHaveBeenCalledTimes(1)
    const btn = [...document.querySelectorAll('button')].find((b) => b.type === 'submit')!
    expect(btn.textContent).toContain('Menyimpan…')
    resolve({ ...TRANSPORT, id: 'new' })
    await flushPromises()
  })

  it('does not emit saved when closed while the save is pending', async () => {
    let resolve!: (v: unknown) => void
    createTransport.mockReturnValue(new Promise((r) => (resolve = r)))
    const w = await mountModal()
    await type('mt-name', 'a')
    await type('mt-host', 'smtp.example.test')
    await type('mt-username', 'u')
    await type('mt-password', 'p')
    await submit()
    await w.setProps({ open: false })
    resolve({ ...TRANSPORT, id: 'new' })
    await flushPromises()
    expect(w.emitted('saved')).toBeUndefined()
    expect(useToast().toasts.value.map((t) => t.message)).toContain('Server SMTP disimpan')
  })
})
