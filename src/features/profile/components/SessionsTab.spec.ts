import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import SessionsTab from '@/features/profile/components/SessionsTab.vue'
import type { UserSession } from '@/features/profile/types'

const logoutMutateAsync = vi.fn().mockResolvedValue({})
const sessions = ref<UserSession[]>([])

vi.mock('@/features/profile/api/profile.queries', () => ({
  useSessionsQuery: () => ({ data: sessions, isLoading: ref(false), isError: ref(false) }),
  useRevokeSessionMutation: () => ({ mutateAsync: vi.fn(), isPending: ref(false) }),
  useLogoutOtherDevicesMutation: () => ({ mutateAsync: logoutMutateAsync, isPending: ref(false) }),
}))
vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}))

const base = {
  deviceName: '',
  ipAddress: '1.1.1.1',
  userAgent: '',
  lastUsedAt: null,
  createdAt: '2026-11-01T00:00:00Z',
  expiresAt: '2026-12-01T00:00:00Z',
}

describe('SessionsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.body.innerHTML = ''
    sessions.value = [
      { ...base, id: 's1', deviceName: 'Chrome Linux', isCurrent: true },
      { ...base, id: 's2', deviceName: 'Safari iPhone', isCurrent: false },
    ]
  })

  it('labels the current session and gives it no revoke button', () => {
    const wrapper = mount(SessionsTab)
    const rows = wrapper.findAll('li')
    expect(rows[0]!.text()).toContain('Perangkat ini')
    expect(rows[0]!.text()).not.toContain('Cabut')
    expect(rows[1]!.text()).toContain('Cabut')
  })

  it('logs out other devices only after confirmation', async () => {
    const wrapper = mount(SessionsTab, { attachTo: document.body })
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Keluar dari semua perangkat lain')!
      .trigger('click')
    expect(logoutMutateAsync).not.toHaveBeenCalled()
    const confirm = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Keluar',
    )!
    confirm.click()
    await flushPromises()
    expect(logoutMutateAsync).toHaveBeenCalledTimes(1)
  })

  it('shows 5 sessions by default and toggles to scrollable full list', async () => {
    sessions.value = Array.from({ length: 7 }, (_, i) => ({
      ...base,
      id: `s${i + 1}`,
      deviceName: `Device ${i + 1}`,
      isCurrent: i === 0,
    }))
    const wrapper = mount(SessionsTab)
    expect(wrapper.findAll('li')).toHaveLength(5)
    expect(wrapper.find('ul').classes()).not.toContain('overflow-y-auto')

    const toggle = wrapper.findAll('button').find((b) => b.text().includes('Tampilkan semua'))!
    await toggle.trigger('click')
    expect(wrapper.findAll('li')).toHaveLength(7)
    expect(wrapper.find('ul').classes()).toContain('overflow-y-auto')
    expect(wrapper.find('ul').classes()).toContain('max-h-96')

    const collapse = wrapper
      .findAll('button')
      .find((b) => b.text().includes('Tampilkan 5 terbaru'))!
    await collapse.trigger('click')
    expect(wrapper.findAll('li')).toHaveLength(5)
  })
})
