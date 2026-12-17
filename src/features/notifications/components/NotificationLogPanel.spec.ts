import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref, unref, type Ref } from 'vue'

const seen: Record<string, unknown>[] = []
const mutate = vi.hoisted(() => () => ({
  mutateAsync: async () => ({}),
  isPending: { value: false },
}))
const state = vi.hoisted(() => ({
  logs: [] as unknown[],
  meta: {} as Record<string, number>,
  dummy: false,
}))
vi.mock('@/features/platform-console/dummy/flag', () => ({
  isConsoleDummyEnabled: () => state.dummy,
}))

vi.mock('@/features/notifications/api/notifications.queries', () => ({
  useNotificationLogsQuery: (params: Ref<Record<string, unknown>>) => {
    seen.push(unref(params))
    return {
      data: ref({ data: state.logs, meta: state.meta }),
      isPending: ref(false),
      isError: ref(false),
      refetch: vi.fn().mockResolvedValue({}),
      params,
    }
  },
  useRetryNotificationLogMutation: mutate,
  useCancelNotificationLogMutation: mutate,
}))
vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ can: () => true }) }))

import NotificationLogPanel from './NotificationLogPanel.vue'

const log = {
  id: 'l1',
  event_type: 'invoice.paid',
  template_code: 'invoice.paid',
  channel: 'email',
  recipient_type: 'user',
  destination: 'a@b.id',
  body: 'Halo',
  status: 'failed',
  attempts: 1,
  max_attempts: 3,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
}

describe('NotificationLogPanel', () => {
  beforeEach(() => {
    seen.length = 0
    state.dummy = false
    state.logs = [log]
    state.meta = { limit: 10, offset: 0, count: 1 }
  })

  it('initialStatus="failed" queries the API with status=failed', async () => {
    mount(NotificationLogPanel, { props: { initialStatus: 'failed' } })
    await flushPromises()
    expect(seen[0]!.status).toBe('failed')
  })

  it('updates the status filter when initialStatus changes while mounted', async () => {
    const wrapper = mount(NotificationLogPanel, { props: { initialStatus: 'all' } })
    await flushPromises()
    await wrapper.setProps({ initialStatus: 'failed' })
    await flushPromises()
    expect(
      (wrapper.find('select[aria-label="Filter status"]').element as HTMLSelectElement).value,
    ).toBe('failed')
    expect(seen.length).toBeGreaterThan(0)
  })

  it('without initialStatus does not filter by status', async () => {
    mount(NotificationLogPanel)
    await flushPromises()
    expect(seen[0]!.status).toBeUndefined()
  })

  it('pagination text omits total and never says offset', async () => {
    const wrapper = mount(NotificationLogPanel)
    await flushPromises()
    expect(wrapper.text()).toContain('Menampilkan 1–1')
    expect(wrapper.text()).not.toContain('dari total')
    expect(wrapper.text()).not.toMatch(/Menampilkan [^D]*dari \d/)
    expect(wrapper.text().toLowerCase()).not.toContain('offset')
  })

  it('uses Indonesian copy', async () => {
    const wrapper = mount(NotificationLogPanel)
    await flushPromises()
    const text = wrapper.text()
    for (const bad of [
      'Notification logs',
      'Selected log',
      'Reset filters',
      'Retry',
      'Cancel',
      'Recipient',
      'Updated',
    ]) {
      expect(text).not.toContain(bad)
    }
    const buttons = wrapper.findAll('button').map((b) => b.text())
    expect(buttons).toContain('Kirim ulang')
    expect(buttons).toContain('Batalkan')
    expect(buttons).toContain('Atur ulang filter')
  })

  it('shows sender column from provider_response', async () => {
    state.logs = [
      {
        ...log,
        provider_response: { from_email: 'tagihan@example.test', sender_source: 'db' },
      },
    ]
    const wrapper = mount(NotificationLogPanel)
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('Dikirim dari')
    expect(text).toContain('tagihan@example.test')
    expect(text).toContain('Pengaturan')
  })

  it('shows dash for legacy logs without sender_source', async () => {
    const wrapper = mount(NotificationLogPanel)
    await flushPromises()
    const cells = wrapper.findAll('tbody tr:first-child td')
    expect(cells[4]!.text()).toBe('-')
  })

  it('hides 30-day card when dummy flag off', async () => {
    const wrapper = mount(NotificationLogPanel)
    await flushPromises()
    expect(wrapper.text()).not.toContain('Email terkirim 30 hari')
    expect(wrapper.text()).not.toContain('Data contoh')
  })

  it('shows 30-day card with dummy badge when flag on', async () => {
    state.dummy = true
    const wrapper = mount(NotificationLogPanel)
    await flushPromises()
    expect(wrapper.text()).toContain('Email terkirim 30 hari')
    expect(wrapper.text()).toContain('Data contoh')
  })
})
