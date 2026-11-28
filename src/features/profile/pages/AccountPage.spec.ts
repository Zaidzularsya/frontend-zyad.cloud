import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'

import AccountPage from '@/features/profile/pages/AccountPage.vue'

vi.mock('@/features/profile/api/profile.queries', () => ({
  useMeQuery: () => ({ data: { value: { id: 'u1' } }, isError: { value: false } }),
}))

async function mountAt(url: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/app/account', component: AccountPage }],
  })
  await router.push(url)
  await router.isReady()
  return mount(AccountPage, {
    global: {
      plugins: [router],
      stubs: {
        SecurityTab: { template: '<div data-test="security" />' },
        SessionsTab: { template: '<div data-test="sessions" />' },
        NotificationPreferencePanel: { template: '<div data-test="notif" />' },
      },
    },
  })
}

describe('AccountPage', () => {
  it('renders the security panel by default', async () => {
    const w = await mountAt('/app/account')
    expect(w.find('[data-test="security"]').exists()).toBe(true)
    expect(w.find('[data-test="sessions"]').exists()).toBe(false)
    expect(w.text()).toContain('Akun & keamanan')
  })
  it('renders sessions for ?tab=sesi', async () => {
    const w = await mountAt('/app/account?tab=sesi')
    expect(w.find('[data-test="sessions"]').exists()).toBe(true)
    expect(w.find('[data-test="security"]').exists()).toBe(false)
  })
})
