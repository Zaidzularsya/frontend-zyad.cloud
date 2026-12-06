import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import ResetPasswordPage from '@/features/auth/pages/ResetPasswordPage.vue'
import { router } from '@/app/router'

const validate = vi.fn()
const reset = vi.fn()
vi.mock('@/features/auth/api/auth.api', () => ({
  authApi: {
    validateResetToken: (t: string) => validate(t),
    resetPassword: (...a: unknown[]) => reset(...a),
  },
}))

const clearSession = vi.fn()
vi.mock('@/stores/auth.store', () => ({ useAuthStore: () => ({ clearSession }) }))

async function mountPage(query = '?token=abc') {
  const testRouter = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/reset-password', component: ResetPasswordPage },
      { path: '/auth/login', name: 'login', component: { template: '<div />' } },
    ],
  })
  await testRouter.push('/reset-password' + query)
  await testRouter.isReady()
  const wrapper = mount(ResetPasswordPage, { global: { plugins: [testRouter] } })
  await flushPromises()
  return wrapper
}

async function fill(wrapper: Awaited<ReturnType<typeof mountPage>>, p: string, c: string) {
  await wrapper.find('input[name="password"]').setValue(p)
  await wrapper.find('input[name="password_confirmation"]').setValue(c)
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

describe('ResetPasswordPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows a message and login link for an invalid token', async () => {
    validate.mockRejectedValue({ response: { data: { code: 'AUTH_RESET_TOKEN_INVALID' } } })
    const wrapper = await mountPage()
    expect(wrapper.text()).toContain('Link tidak valid')
    expect(wrapper.findComponent({ name: 'RouterLink' }).props('to')).toEqual({ name: 'login' })
  })

  it('rejects a mismatching confirmation', async () => {
    validate.mockResolvedValue({ valid: true })
    const wrapper = await mountPage()
    await fill(wrapper, 'Password123!', 'Different123!')
    expect(wrapper.text()).toContain('Konfirmasi password tidak cocok')
    expect(reset).not.toHaveBeenCalled()
  })

  it('shows success and a login link after reset', async () => {
    validate.mockResolvedValue({ valid: true })
    reset.mockResolvedValue({})
    const wrapper = await mountPage()
    await fill(wrapper, 'Password123!', 'Password123!')
    expect(reset).toHaveBeenCalledWith('abc', 'Password123!', 'Password123!')
    expect(wrapper.text()).toContain('Password berhasil diatur')
    expect(wrapper.findComponent({ name: 'RouterLink' }).props('to')).toEqual({ name: 'login' })
    // BE mencabut semua sesi; sesi lokal dibersihkan supaya link login tidak memantul 401.
    expect(clearSession).toHaveBeenCalledTimes(1)
  })

  it('keeps the session when reset fails', async () => {
    validate.mockResolvedValue({ valid: true })
    reset.mockRejectedValue({ response: { data: { code: 'AUTH_RESET_TOKEN_INVALID' } } })
    const wrapper = await mountPage()
    await fill(wrapper, 'Password123!', 'Password123!')
    expect(wrapper.text()).toContain('Link tidak valid')
    expect(clearSession).not.toHaveBeenCalled()
  })

  it('TestResetRouteNotGuestOnly: reset-password route is not guest-only', () => {
    const route = router.getRoutes().find((r) => r.name === 'reset-password')
    expect(route).toBeDefined()
    expect(route!.meta.guestOnly).toBeFalsy()
    expect(router.resolve({ path: '/reset-password', query: { token: 'x' } }).name).toBe(
      'reset-password',
    )
  })
})
