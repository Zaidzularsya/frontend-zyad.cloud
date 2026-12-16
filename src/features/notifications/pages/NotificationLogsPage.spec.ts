import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'

const route = vi.hoisted(() => ({ query: {} as Record<string, unknown> }))
vi.mock('vue-router', () => ({ useRoute: () => route }))
vi.mock('@/features/notifications/components/NotificationLogPanel.vue', () => ({
  default: {
    props: ['initialStatus'],
    template: '<div data-testid="panel">{{ initialStatus }}</div>',
  },
}))

import NotificationLogsPage from './NotificationLogsPage.vue'

describe('NotificationLogsPage', () => {
  it('renders header and passes ?status=failed to the panel', () => {
    Object.assign(route, reactive({ query: { status: 'failed' } }))
    const wrapper = mount(NotificationLogsPage)
    expect(wrapper.text()).toContain('Riwayat Pengiriman')
    expect(wrapper.text()).toContain('Email dan WhatsApp yang dikirim sistem, termasuk yang gagal.')
    expect(wrapper.find('[data-testid="panel"]').text()).toBe('failed')
  })

  it('ignores unknown status', () => {
    route.query = { status: 'bogus' }
    const wrapper = mount(NotificationLogsPage)
    expect(wrapper.find('[data-testid="panel"]').text()).toBe('all')
  })
})
