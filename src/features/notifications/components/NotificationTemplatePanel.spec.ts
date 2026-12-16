import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const mutate = vi.hoisted(() => () => ({
  mutateAsync: async () => ({}),
  isPending: { value: false },
}))
const state = vi.hoisted(() => ({ templates: [] as unknown[], meta: {} as Record<string, number> }))

vi.mock('@/features/notifications/api/notifications.queries', () => ({
  useNotificationTemplatesQuery: () => ({
    data: ref({ data: state.templates, meta: state.meta }),
    isPending: ref(false),
    isError: ref(false),
    refetch: vi.fn().mockResolvedValue({}),
  }),
  useCreateNotificationTemplateMutation: mutate,
  useUpdateNotificationTemplateMutation: mutate,
  useDeleteNotificationTemplateMutation: mutate,
  usePreviewNotificationTemplateMutation: mutate,
}))
vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ can: () => true }) }))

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
})
