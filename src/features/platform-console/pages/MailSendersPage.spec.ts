import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const listTransports = vi.hoisted(() => vi.fn())
const listSenders = vi.hoisted(() => vi.fn())

vi.mock('../api/mail.api', async (orig) => ({
  ...(await orig<typeof import('../api/mail.api')>()),
  mailApi: {
    listTransports,
    listSenders,
    createTransport: vi.fn(),
    updateTransport: vi.fn(),
    saveSender: vi.fn(),
    testTransport: vi.fn(),
    testSender: vi.fn(),
  },
}))

import { useAuthStore } from '@/stores/auth.store'
import MailSendersPage from './MailSendersPage.vue'
import MailSenderModal from '../components/MailSenderModal.vue'
import MailTestModal from '../components/MailTestModal.vue'
import MailTransportModal from '../components/MailTransportModal.vue'

const TRANSPORT = {
  id: 't1',
  name: 'Sumopod',
  host: 'smtp.example.test',
  port: 465,
  security: 'ssl',
  username: 'apikey-user',
  has_password: true,
  is_active: true,
  last_test_at: '2026-12-16T10:00:00Z',
  last_test_status: 'ok',
  last_test_error: '',
  updated_at: '2026-12-16T10:00:00Z',
}

const LABELS = {
  account: 'Akun & keamanan',
  billing: 'Tagihan',
  support: 'Dukungan & operasional',
  info: 'Info & pengumuman',
}

function slot(category: keyof typeof LABELS, sender: unknown = null, count = 2) {
  return {
    category,
    label: LABELS[category],
    sender,
    template_count: count,
    effective_source: sender ? 'db' : 'env',
  }
}

const BILLING_SENDER = {
  category: 'billing',
  from_email: 'billing@example.test',
  from_name: 'Zyad Billing',
  reply_to_email: 'finance@example.test',
  reply_to_name: '',
  transport_id: 't1',
  is_active: true,
  updated_at: '2026-12-16T10:00:00Z',
}

const SLOTS = [slot('account'), slot('billing', BILLING_SENDER, 3), slot('support'), slot('info')]

const MANAGE = ['platform.mail.sender.read', 'platform.mail.sender.manage']
const READ_ONLY = ['platform.mail.sender.read']

let wrapper: VueWrapper | null = null

async function mountPage(permissions: string[]) {
  setActivePinia(createPinia())
  useAuthStore().user = { id: 'u1', name: 'A', email: 'a@example.test', permissions } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(MailSendersPage, {
    attachTo: document.body,
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return wrapper
}

function buttonTexts(w: VueWrapper): string[] {
  return w.findAll('button').map((b) => b.text())
}

describe('MailSendersPage', () => {
  beforeEach(() => {
    listTransports.mockReset().mockResolvedValue([])
    listSenders.mockReset().mockResolvedValue(SLOTS)
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('renders empty transport state with add button for manager', async () => {
    const w = await mountPage(MANAGE)
    expect(w.text()).toContain(
      'Belum ada server SMTP. Email sistem memakai pengirim bawaan server.',
    )
    expect(buttonTexts(w)).toContain('Tambah server SMTP')
    expect(w.text()).toContain('Perubahan berlaku dalam 1 menit.')
  })

  it('renders transport summary without password', async () => {
    listTransports.mockResolvedValue([TRANSPORT])
    const w = await mountPage(MANAGE)
    expect(w.text()).toContain('smtp.example.test:465')
    expect(w.text()).toContain('SSL')
    expect(w.text()).toContain('user: ••••')
    expect(w.text()).toContain('Uji terakhir OK')
    expect(w.html()).not.toContain('apikey-user')
  })

  it('shows friendly last test error', async () => {
    listTransports.mockResolvedValue([
      {
        ...TRANSPORT,
        last_test_status: 'failed',
        last_test_error: 'dial tcp: lookup smtp.example.test: no such host',
      },
    ])
    const w = await mountPage(MANAGE)
    expect(w.text()).toContain('Uji terakhir gagal')
    expect(w.text()).not.toContain('Uji terakhir gagal:')
    expect(w.text()).toContain('Host SMTP tidak ditemukan. Periksa penulisan host.')
  })

  it('shows never tested and inactive badge', async () => {
    listTransports.mockResolvedValue([
      { ...TRANSPORT, is_active: false, last_test_status: '', last_test_at: null },
    ])
    const w = await mountPage(MANAGE)
    expect(w.text()).toContain('Belum pernah diuji')
    expect(w.text()).toContain('Nonaktif')
  })

  it('renders four category rows in fixed order with labels and counts', async () => {
    listTransports.mockResolvedValue([TRANSPORT])
    listSenders.mockResolvedValue([SLOTS[3], SLOTS[2], SLOTS[1], SLOTS[0]])
    const w = await mountPage(MANAGE)
    const rows = w.findAll('[data-testid="sender-row"]')
    expect(rows).toHaveLength(4)
    const text = rows.map((r) => r.text())
    expect(text[0]).toContain('Akun & keamanan')
    expect(text[1]).toContain('Tagihan')
    expect(text[2]).toContain('Dukungan & operasional')
    expect(text[3]).toContain('Info & pengumuman')
    const addr = rows[1]!.findAll('span.wrap-anywhere').map((x) => x.text())
    expect(addr).toEqual(['Zyad Billing', '<billing@example.test>'])
    expect(text[1]).toContain('finance@example.test')
    expect(text[1]).toContain('3')
    expect(text[2]).toContain('Belum diatur · pakai bawaan server')
    expect(rows[2]!.findAll('button').map((b) => b.text())).toEqual(['Atur'])
    expect(rows[1]!.findAll('button').map((b) => b.text())).toEqual(['Ubah', 'Kirim email uji'])
  })

  it('notes inactive sender falls back to server default', async () => {
    listSenders.mockResolvedValue([
      { ...slot('billing', { ...BILLING_SENDER, is_active: false }), effective_source: 'env' },
      slot('account'),
      slot('support'),
      slot('info'),
    ])
    const w = await mountPage(MANAGE)
    const row = w.findAll('[data-testid="sender-row"]')[1]!
    expect(row.text()).toContain('Tidak aktif · pakai bawaan server')
  })

  it('hides all mutate and test buttons for read-only user', async () => {
    listTransports.mockResolvedValue([TRANSPORT])
    const w = await mountPage(READ_ONLY)
    expect(w.findAll('[data-testid="sender-row"]')).toHaveLength(4)
    const texts = buttonTexts(w)
    for (const t of ['Ubah', 'Atur', 'Tambah server SMTP', 'Kirim email uji']) {
      expect(texts).not.toContain(t)
    }
    listTransports.mockResolvedValue([])
    wrapper?.unmount()
    const w2 = await mountPage(READ_ONLY)
    expect(buttonTexts(w2)).not.toContain('Tambah server SMTP')
  })

  it('shows error state with retry', async () => {
    listSenders.mockRejectedValue(new Error('boom'))
    const w = await mountPage(MANAGE)
    expect(w.text()).toContain('Gagal memuat pengaturan email.')
    const before = listSenders.mock.calls.length
    const retry = w.findAll('button').find((b) => b.text() === 'Coba lagi')!
    await retry.trigger('click')
    await flushPromises()
    expect(listSenders.mock.calls.length).toBeGreaterThan(before)
  })

  it('shows error state with retry when transports fail', async () => {
    listTransports.mockRejectedValue(new Error('boom'))
    const w = await mountPage(MANAGE)
    expect(w.text()).toContain('Gagal memuat pengaturan email.')
    const before = listTransports.mock.calls.length
    await w
      .findAll('button')
      .find((b) => b.text() === 'Coba lagi')!
      .trigger('click')
    await flushPromises()
    expect(listTransports.mock.calls.length).toBeGreaterThan(before)
  })

  it('labels transport buttons with the server name', async () => {
    listTransports.mockResolvedValue([TRANSPORT])
    const w = await mountPage(MANAGE)
    const card = w.find('[data-testid="transport-card"]')
    expect(card.find('[aria-label="Ubah server Sumopod"]').exists()).toBe(true)
    expect(card.find('[aria-label="Kirim email uji ke server Sumopod"]').exists()).toBe(true)
  })

  it('opens transport modal with existing transport when sender modal needs one', async () => {
    listTransports.mockResolvedValue([TRANSPORT])
    const w = await mountPage(MANAGE)
    await w.get('button[aria-label="Atur pengirim Akun & keamanan"]').trigger('click')
    expect(w.getComponent(MailSenderModal).props('open')).toBe(true)
    w.getComponent(MailSenderModal).vm.$emit('need-transport')
    await flushPromises()
    expect(w.getComponent(MailSenderModal).props('open')).toBe(false)
    const tm = w.getComponent(MailTransportModal)
    expect(tm.props('open')).toBe(true)
    expect(tm.props('transport')).toMatchObject({ id: 't1' })
  })

  it('opens empty transport form when no transport exists', async () => {
    const w = await mountPage(MANAGE)
    await w.get('button[aria-label="Atur pengirim Akun & keamanan"]').trigger('click')
    w.getComponent(MailSenderModal).vm.$emit('need-transport')
    await flushPromises()
    const tm = w.getComponent(MailTransportModal)
    expect(tm.props('open')).toBe(true)
    expect(tm.props('transport')).toBeNull()
  })

  it('hides the user mask when the transport has no username', async () => {
    listTransports.mockResolvedValue([{ ...TRANSPORT, username: '', security: 'none', port: 25 }])
    const w = await mountPage(MANAGE)
    expect(w.find('[data-testid="transport-card"]').text()).not.toContain('user:')
  })

  it('uses distinct fallback labels for inactive sender and disabled SMTP server', async () => {
    listSenders.mockResolvedValue([
      slot('account', { ...BILLING_SENDER, category: 'account', is_active: false }),
      { ...slot('billing', BILLING_SENDER, 3), effective_source: 'env' },
      slot('support'),
      slot('info'),
    ])
    const w = await mountPage(MANAGE)
    const rows = w.findAll('[data-testid="sender-row"]')
    expect(rows[0]!.text()).toContain('Tidak aktif · pakai bawaan server')
    expect(rows[1]!.text()).toContain('Server SMTP nonaktif · pakai bawaan server')
    expect(rows[1]!.text()).not.toContain('Tidak aktif')
  })

  it('opens the test modal for the saved transport', async () => {
    const w = await mountPage(MANAGE)
    w.getComponent(MailTransportModal).vm.$emit('saved', { ...TRANSPORT, id: 'new-1' })
    await flushPromises()
    expect(w.getComponent(MailTransportModal).props('open')).toBe(false)
    const tm = w.getComponent(MailTestModal)
    expect(tm.props('open')).toBe(true)
    expect(tm.props('target')).toEqual({ kind: 'transport', id: 'new-1' })
  })
})
