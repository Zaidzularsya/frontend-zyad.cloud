import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const testTransport = vi.hoisted(() => vi.fn())
const testSender = vi.hoisted(() => vi.fn())

vi.mock('../api/mail.api', async (orig) => ({
  ...(await orig<typeof import('../api/mail.api')>()),
  mailApi: { testTransport, testSender },
}))

import { useAuthStore } from '@/stores/auth.store'
import MailTestModal from './MailTestModal.vue'

type Target = InstanceType<typeof MailTestModal>['$props']['target']
const TRANSPORT_TARGET: Target = { kind: 'transport', id: 't1' }
const CATEGORY_TARGET: Target = { kind: 'category', category: 'billing', label: 'Tagihan' }
const RAW = 'dial tcp: lookup smtp.example.test on 10.0.0.1:53: no such host'

let wrapper: VueWrapper | null = null

async function mountModal(target: Target = TRANSPORT_TARGET) {
  setActivePinia(createPinia())
  useAuthStore().user = { id: 'u1', name: 'A', email: 'admin@example.test' } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(MailTestModal, {
    attachTo: document.body,
    props: { open: true, target },
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return wrapper
}

function input(): HTMLInputElement {
  return document.body.querySelector('#mtest-to') as HTMLInputElement
}
function sendButton(): HTMLButtonElement {
  return [...document.body.querySelectorAll('button')].find(
    (b) => b.type === 'submit',
  ) as HTMLButtonElement
}
async function send(to?: string) {
  if (to !== undefined) {
    input().value = to
    input().dispatchEvent(new Event('input'))
  }
  sendButton().click()
  await flushPromises()
}

describe('MailTestModal', () => {
  beforeEach(() => {
    testTransport.mockReset()
    testSender.mockReset()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('defaults recipient to current user email and focuses it', async () => {
    await mountModal()
    expect(input().value).toBe('admin@example.test')
    expect(document.activeElement).toBe(input())
    expect(document.body.textContent).toContain('Kirim email uji')
    expect(document.body.textContent).toContain('Server SMTP')
  })

  it('transport target calls testTransport with recipient and optional fromEmail', async () => {
    testTransport.mockResolvedValue({ status: 'ok', message_id: 'm1' })
    await mountModal()
    await send('lain@example.test')
    expect(testTransport).toHaveBeenCalledWith('t1', 'lain@example.test', undefined)

    const fromEl = document.body.querySelector('#mtest-from') as HTMLInputElement
    fromEl.value = 'noreply@example.test'
    fromEl.dispatchEvent(new Event('input'))
    await send('lain@example.test')
    expect(testTransport).toHaveBeenLastCalledWith(
      't1',
      'lain@example.test',
      'noreply@example.test',
    )
  })

  it('category target calls testSender', async () => {
    testSender.mockResolvedValue({ status: 'ok' })
    await mountModal(CATEGORY_TARGET)
    expect(document.body.textContent).toContain('Tagihan')
    await send()
    expect(testSender).toHaveBeenCalledWith('billing', 'admin@example.test')
  })

  it('shows success with message id', async () => {
    testTransport.mockResolvedValue({ status: 'ok', message_id: 'abc-123' })
    await mountModal()
    await send()
    expect(document.body.textContent).toContain('Email uji terkirim. Message ID: abc-123')
  })

  it('shows success without message id', async () => {
    testTransport.mockResolvedValue({ status: 'ok' })
    await mountModal()
    await send()
    expect(document.body.textContent).toContain('Email uji terkirim.')
    expect(document.body.textContent).not.toContain('Message ID')
  })

  it('shows friendly failure with technical details', async () => {
    testTransport.mockResolvedValue({ status: 'failed', error: RAW })
    await mountModal()
    await send()
    const text = document.body.textContent ?? ''
    expect(text).toContain('Gagal: Host SMTP tidak ditemukan. Periksa penulisan host.')
    const details = document.body.querySelector('details') as HTMLDetailsElement
    expect(details.textContent).toContain('Detail teknis')
    expect(details.textContent).toContain(RAW)
    // Teks mentah hanya ada di dalam details.
    expect((text.match(/10\.0\.0\.1/g) ?? []).length).toBe(1)
  })

  it('shows rate limit message on 429', async () => {
    testTransport.mockRejectedValue({ response: { status: 429, data: {} } })
    await mountModal()
    await send()
    expect(document.body.textContent).toContain(
      'Terlalu banyak uji. Coba lagi dalam beberapa menit.',
    )
  })

  it('blocks invalid recipient client-side', async () => {
    await mountModal()
    await send('bukan-email')
    expect(document.body.textContent).toContain('Alamat email tidak valid')
    expect(testTransport).not.toHaveBeenCalled()
  })

  it('disables send and shows progress while pending', async () => {
    let resolve!: (v: unknown) => void
    testTransport.mockReturnValue(new Promise((r) => (resolve = r)))
    await mountModal()
    await send()
    expect(sendButton().disabled).toBe(true)
    expect(sendButton().textContent).toContain('Mengirim…')
    resolve({ status: 'ok' })
    await flushPromises()
  })

  it('ignores a stale result after the modal is closed and reopened on another target', async () => {
    let resolve!: (v: unknown) => void
    testTransport.mockReturnValue(new Promise((r) => (resolve = r)))
    const w = await mountModal()
    await send()
    await w.setProps({ open: false })
    await w.setProps({ open: true, target: CATEGORY_TARGET })
    await flushPromises()
    resolve({ status: 'ok', message_id: 'stale-1' })
    await flushPromises()
    expect(document.body.textContent).not.toContain('Email uji terkirim')
    expect(sendButton().disabled).toBe(false)
  })

  it('ignores a stale error after close', async () => {
    let reject!: (e: unknown) => void
    testTransport.mockReturnValue(new Promise((_, r) => (reject = r)))
    const w = await mountModal()
    await send()
    await w.setProps({ open: false })
    await w.setProps({ open: true })
    await flushPromises()
    reject({ response: { status: 429, data: {} } })
    await flushPromises()
    expect(document.body.textContent).not.toContain('Terlalu banyak uji')
  })
})
