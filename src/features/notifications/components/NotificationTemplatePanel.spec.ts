import { VueQueryPlugin, QueryClient } from '@tanstack/vue-query'
import { config, flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const mutate = vi.hoisted(() => () => ({
  mutateAsync: async () => ({}),
  isPending: { value: false },
}))
const state = vi.hoisted(() => ({
  templates: [] as unknown[],
  meta: {} as Record<string, number>,
  canMailRead: true,
  lastParams: null as Record<string, unknown> | null,
  paramsRef: null as { value: Record<string, unknown> } | null,
  createPayload: null as Record<string, unknown> | null,
  senders: [] as unknown[],
  previewResponse: {} as Record<string, unknown>,
}))
const listSenders = vi.hoisted(() => vi.fn())
vi.mock('@/features/platform-console/api/mail.api', async (orig) => ({
  ...(await orig<object>()),
  mailApi: { listSenders },
}))

vi.mock('@/features/notifications/api/notifications.queries', () => ({
  useNotificationTemplatesQuery: (params: { value: Record<string, unknown> }) => ({
    _p: (state.paramsRef = params),
    data: ref({ data: state.templates, meta: state.meta }),
    isPending: ref(false),
    isError: ref(false),
    refetch: vi.fn().mockResolvedValue({}),
  }),
  useCreateNotificationTemplateMutation: () => ({
    mutateAsync: async (payload: Record<string, unknown>) => {
      state.createPayload = payload
      return {}
    },
    isPending: { value: false },
  }),
  useUpdateNotificationTemplateMutation: mutate,
  useDeleteNotificationTemplateMutation: mutate,
  usePreviewNotificationTemplateMutation: () => ({
    mutateAsync: async () => state.previewResponse,
    isPending: { value: false },
  }),
}))
vi.mock('@/stores/auth.store', () => ({
  useAuthStore: () => ({
    can: (p: string) => (p === 'platform.mail.sender.read' ? state.canMailRead : true),
  }),
}))

import NotificationTemplatePanel from './NotificationTemplatePanel.vue'

function tpl(id: string, isSystem: boolean) {
  return {
    id,
    code: `code.${id}`,
    name: `Template ${id}`,
    channel: 'email',
    locale: 'id-ID',
    body_template: 'Halo',
    available_variables: [],
    sample_payload: {},
    version: 1,
    status: 'active',
    is_system: isSystem,
    is_active: true,
    updated_at: '2026-12-01T00:00:00Z',
  }
}

function buttonTexts(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll('button').map((b) => b.text())
}

describe('NotificationTemplatePanel', () => {
  beforeEach(() => {
    config.global.plugins = [[VueQueryPlugin, { queryClient: new QueryClient() }]]
    state.canMailRead = true
    state.createPayload = null
    state.previewResponse = {}
    listSenders.mockReset()
    listSenders.mockResolvedValue(state.senders)
    state.templates = [tpl('a', true), tpl('b', false)]
    state.meta = { limit: 10, offset: 0, count: 2 }
  })

  it('hides Hapus for system templates but keeps Nonaktifkan', async () => {
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    // first template (system) is auto-selected
    expect(buttonTexts(wrapper)).not.toContain('Hapus')
    expect(wrapper.text()).toContain('Nonaktifkan')
  })

  it('shows Hapus for non-system templates and asks confirmation', async () => {
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    await wrapper.findAll('article')[1]!.trigger('click')
    expect(buttonTexts(wrapper)).toContain('Hapus')
  })

  it('pagination text has no offset and omits total when unknown', async () => {
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('Menampilkan 1–2')
    expect(text).not.toContain('dari')
    expect(text.toLowerCase()).not.toContain('offset')
  })

  it('shows total when API provides it', async () => {
    state.meta = { limit: 10, offset: 0, count: 2, total: 24 }
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    expect(wrapper.text()).toContain('Menampilkan 1–2 dari 24 template')
  })

  it('has no developer copy and uses Indonesian labels', async () => {
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    const text = wrapper.text()
    for (const bad of [
      'CRUD ready',
      'No modal',
      'UX guardrail',
      'Notification templates',
      'Create template',
      'Advanced JSON',
      'Render test',
    ]) {
      expect(text).not.toContain(bad)
    }
    const buttons = buttonTexts(wrapper)
    expect(buttons).toContain('Simpan')
    expect(buttons).toContain('Atur ulang')
    expect(buttons).toContain('Pratinjau')
    expect(buttons).toContain('Template baru')
    expect(buttons).not.toContain('Save')
    expect(buttons).not.toContain('Reset')
  })

  it('edit panel container can shrink (min-w-0) to avoid horizontal overflow', async () => {
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    expect(wrapper.html()).toContain('min-w-0')
    expect(wrapper.html()).not.toContain('xl:grid-cols-[1.15fr_0.85fr]')
  })

  it('filters templates by category', async () => {
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    await wrapper.get('select[aria-label="Filter kategori"]').setValue('billing')
    expect(state.paramsRef!.value).toEqual(expect.objectContaining({ category: 'billing' }))
  })

  it('shows category badge in list', async () => {
    state.templates = [{ ...tpl('a', true), category: 'billing' }]
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    expect(wrapper.get('article').text()).toContain('Tagihan')
  })

  it('shows category select and sends category on create', async () => {
    state.templates = []
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    const select = wrapper.get('select[aria-label="Kategori"]')
    expect((select.element as HTMLSelectElement).value).toBe('support')
    await wrapper.get('input[placeholder="auth.password_reset"]').setValue('x.y')
    await wrapper.get('input[placeholder="Reset kata sandi"]').setValue('Nama')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Buat template')!
      .trigger('click')
    await flushPromises()
    expect(state.createPayload).toEqual(expect.objectContaining({ category: 'support' }))
  })

  const sender = {
    from_email: 'billing@example.test',
    from_name: 'Zyad Billing',
    reply_to_email: 'finance@example.test',
    reply_to_name: '',
    is_active: true,
  }

  it('shows effective sender line for email template', async () => {
    state.templates = [{ ...tpl('a', true), category: 'billing' }]
    listSenders.mockResolvedValue([
      { category: 'billing', label: 'Tagihan', sender, template_count: 1, effective_source: 'db' },
    ])
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    expect(wrapper.text()).toContain(
      'Dikirim dari Zyad Billing <billing@example.test> · Balasan ke finance@example.test',
    )
  })

  it('shows server default sender line when category falls back', async () => {
    state.templates = [{ ...tpl('a', true), category: 'billing' }]
    listSenders.mockResolvedValue([
      {
        category: 'billing',
        label: 'Tagihan',
        sender: null,
        template_count: 1,
        effective_source: 'env',
      },
    ])
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    expect(wrapper.text()).toContain('Dikirim dari pengirim bawaan server')
  })

  it('does not fetch senders without mail read permission', async () => {
    state.canMailRead = false
    state.templates = [{ ...tpl('a', true), category: 'billing' }]
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    expect(listSenders).not.toHaveBeenCalled()
    expect(wrapper.text()).not.toContain('Dikirim dari')
  })

  it('edit path shows the stored category of the selected template', async () => {
    state.templates = [
      { ...tpl('a', true), category: 'billing' },
      { ...tpl('b', false), category: 'info' },
    ]
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    expect((wrapper.get('select[aria-label="Kategori"]').element as HTMLSelectElement).value).toBe(
      'billing',
    )
    await wrapper.findAll('article')[1]!.trigger('click')
    expect((wrapper.get('select[aria-label="Kategori"]').element as HTMLSelectElement).value).toBe(
      'info',
    )
  })

  it('resets offset to 0 when the category filter changes', async () => {
    state.meta = { limit: 10, offset: 0, count: 10, total: 40 }
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Berikutnya')!
      .trigger('click')
    expect(state.paramsRef!.value).toEqual(expect.objectContaining({ offset: 10 }))
    await wrapper.get('select[aria-label="Filter kategori"]').setValue('billing')
    expect(state.paramsRef!.value).toEqual(
      expect.objectContaining({ offset: 0, category: 'billing' }),
    )
  })

  it('shows no sender line for a non-email channel', async () => {
    state.templates = [{ ...tpl('a', true), channel: 'whatsapp', category: 'billing' }]
    listSenders.mockResolvedValue([
      { category: 'billing', label: 'Tagihan', sender, template_count: 1, effective_source: 'db' },
    ])
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    expect(wrapper.text()).not.toContain('Dikirim dari')
  })

  async function runPreview(wrapper: ReturnType<typeof mount>) {
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Pratinjau')!
      .trigger('click')
    await flushPromises()
  }

  it('renders email preview html in a sandboxed iframe with Email (HTML) and Teks tabs', async () => {
    state.previewResponse = {
      subject: 'Halo',
      body: 'Isi teks email',
      html: '<p>Isi HTML</p>',
    }
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    await runPreview(wrapper)

    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs.map((t) => t.text())).toEqual(['Email (HTML)', 'Teks'])
    expect(tabs[0]!.attributes('aria-selected')).toBe('true')
    expect(wrapper.find('[role="tablist"]').exists()).toBe(true)

    const panel = wrapper.get('[role="tabpanel"]')
    expect(panel.attributes('id')).toBe('preview-tabpanel')
    for (const tab of tabs) {
      expect(tab.attributes('aria-controls')).toBe(panel.attributes('id'))
      expect(tab.classes()).toContain('focus-visible:ring-2')
    }
    expect(panel.attributes('aria-labelledby')).toBe(tabs[0]!.attributes('id'))

    const iframe = wrapper.get('iframe')
    expect(iframe.attributes('sandbox')).toBeDefined()
    expect(iframe.attributes('sandbox')).not.toContain('allow-scripts')
    expect(iframe.attributes('srcdoc')).toBe('<p>Isi HTML</p>')
    expect(iframe.attributes('title')).toBe('Pratinjau email HTML')

    await tabs[1]!.trigger('click')
    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(wrapper.text()).toContain('Isi teks email')
    expect(wrapper.findAll('[role="tab"]')[1]!.attributes('aria-selected')).toBe('true')
    expect(wrapper.get('[role="tabpanel"]').attributes('aria-labelledby')).toBe(
      wrapper.findAll('[role="tab"]')[1]!.attributes('id'),
    )
  })

  it('shows plain text only, without iframe or tabs, when preview has no html', async () => {
    state.previewResponse = { body: 'Pesan WhatsApp' }
    const wrapper = mount(NotificationTemplatePanel)
    await flushPromises()
    await runPreview(wrapper)
    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(wrapper.find('[role="tab"]').exists()).toBe(false)
    expect(wrapper.find('[role="tabpanel"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Pesan WhatsApp')
  })
})
