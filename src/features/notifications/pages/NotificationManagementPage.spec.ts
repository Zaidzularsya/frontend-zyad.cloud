import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ can: () => true }) }))
const stub = vi.hoisted(() => ({ template: '<div />' }))
vi.mock('@/features/notifications/components/NotificationLogPanel.vue', () => ({ default: stub }))
vi.mock('@/features/notifications/components/NotificationPreferencePanel.vue', () => ({
  default: stub,
}))
vi.mock('@/features/notifications/components/NotificationTemplatePanel.vue', () => ({
  default: stub,
}))

import NotificationManagementPage from './NotificationManagementPage.vue'

describe('NotificationManagementPage', () => {
  it('renders no developer copy or English labels and keeps tabs working', async () => {
    const wrapper = mount(NotificationManagementPage)
    const text = wrapper.text()
    for (const bad of [
      'CRUD ready',
      'Retry & cancel',
      'Self & admin',
      'No modal',
      'UX guardrail',
      'Template workflow',
      'Quick actions',
      'Notification Management',
    ]) {
      expect(text).not.toContain(bad)
    }
    const tabs = wrapper.findAll('button').map((b) => b.text())
    expect(tabs).toContain('Template')
    expect(tabs).toContain('Riwayat')
    expect(tabs).toContain('Preferensi')
  })
})
