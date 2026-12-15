import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import SecurityTab from '@/features/profile/components/SecurityTab.vue'
import type { Identity, Me } from '@/features/profile/types'

const setupMutateAsync = vi.fn().mockResolvedValue({})
const usernameMutateAsync = vi.fn()
const identities = ref<Identity[]>([])

vi.mock('@/features/profile/api/profile.queries', () => ({
  useIdentitiesQuery: () => ({ data: identities, isLoading: ref(false) }),
  useRequestPasswordSetupMutation: () => ({
    mutateAsync: setupMutateAsync,
    isPending: ref(false),
  }),
  useChangeUsernameMutation: () => ({ mutateAsync: usernameMutateAsync, isPending: ref(false) }),
  useChangePasswordMutation: () => ({ mutateAsync: vi.fn(), isPending: ref(false) }),
}))
vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}))

function makeMe(over: Partial<Me> = {}): Me {
  return {
    id: 'u1',
    name: 'Budi',
    email: 'budi@example.com',
    username: 'budi',
    phone: '',
    profile: {
      avatarUrl: '',
      bio: '',
      jobTitle: '',
      department: '',
      company: '',
      address: '',
      timezone: '',
      language: '',
    },
    hasPassword: true,
    usernameChangeAvailableAt: null,
    ...over,
  }
}

const mountTab = (me: Me) => mount(SecurityTab, { props: { me }, attachTo: document.body })

describe('SecurityTab', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    identities.value = []
    document.body.innerHTML = ''
  })

  it('requests a password setup link when the account has no password', async () => {
    const wrapper = mountTab(makeMe({ hasPassword: false }))
    const button = wrapper.findAll('button').find((b) => b.text() === 'Buat password')!
    await button.trigger('click')
    await flushPromises()
    expect(setupMutateAsync).toHaveBeenCalledWith('budi@example.com')
    expect(wrapper.text()).toContain('Link dikirim ke budi@example.com')
  })

  it('opens the change password modal when the account has a password', async () => {
    const wrapper = mountTab(makeMe())
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Ganti password')!
      .trigger('click')
    expect(document.body.textContent).toContain('Password saat ini')
  })

  it('disables username change during cooldown and shows the date', () => {
    const future = new Date(Date.now() + 10 * 86400000).toISOString()
    const wrapper = mountTab(makeMe({ usernameChangeAvailableAt: future }))
    const button = wrapper.find('[data-test="change-username"]')
    expect(button.attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('Bisa diubah lagi pada')
  })

  it('shows the login warning and a duplicate username error', async () => {
    usernameMutateAsync.mockRejectedValue({
      response: { data: { code: 'USER_USERNAME_ALREADY_EXISTS' } },
    })
    const wrapper = mountTab(makeMe())
    await wrapper.find('[data-test="change-username"]').trigger('click')
    expect(document.body.textContent).toContain('Username dipakai untuk login.')
    const input = document.body.querySelector('input[name="username"]') as HTMLInputElement
    input.value = 'taken-name'
    input.dispatchEvent(new Event('input'))
    document.body.querySelector('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(document.body.textContent).toContain('Username sudah dipakai')
  })

  it('lists linked identities without an unlink button', () => {
    identities.value = [
      { provider: 'google', providerEmail: 'budi@gmail.com', linkedAt: '2026-11-01T00:00:00Z' },
    ]
    const wrapper = mountTab(makeMe())
    expect(wrapper.text()).toContain('google')
    expect(wrapper.text()).toContain('budi@gmail.com')
    expect(wrapper.text()).toContain('2026')
    expect(wrapper.text().toLowerCase()).not.toContain('putuskan')
    expect(wrapper.text().toLowerCase()).not.toContain('unlink')
  })
})
