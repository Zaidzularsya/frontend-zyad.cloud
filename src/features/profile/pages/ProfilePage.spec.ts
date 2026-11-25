import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { RouterView, createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import ProfilePage from '@/features/profile/pages/ProfilePage.vue'
import type { Me } from '@/features/profile/types'
import { useAuthStore } from '@/stores/auth.store'

const me: Me = {
  id: 'u1',
  name: 'Budi',
  email: 'budi@example.com',
  username: 'budi',
  phone: '',
  profile: {
    avatarUrl: '',
    bio: '',
    jobTitle: '',
    department: 'Ops',
    company: 'Acme',
    address: '',
    timezone: 'Asia/Jakarta',
    language: 'id',
  },
  hasPassword: true,
  usernameChangeAvailableAt: null,
}

const updateMutateAsync = vi.fn().mockResolvedValue({})
vi.mock('@/features/profile/api/profile.queries', () => ({
  useMeQuery: () => ({ data: { value: me }, isError: { value: false } }),
  useUpdateProfileMutation: () => ({ mutateAsync: updateMutateAsync, isPending: { value: false } }),
  useUploadAvatarMutation: () => ({ mutateAsync: vi.fn(), isPending: { value: false } }),
  useRemoveAvatarMutation: () => ({ mutateAsync: vi.fn(), isPending: { value: false } }),
}))
vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}))

async function mountPage() {
  setActivePinia(createPinia())
  useAuthStore().user = { roles: ['organization_owner'], permissions: [] } as never
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/app/profile', name: 'profile', component: ProfilePage },
      { path: '/app/account', name: 'account', component: { template: '<div />' } },
      {
        path: '/login',
        name: 'login',
        component: { template: '<div />' },
        meta: { guestOnly: true },
      },
      { path: '/other', name: 'other', component: { template: '<div />' } },
    ],
  })
  await router.push('/app/profile')
  await router.isReady()
  // Dirakit lewat RouterView agar onBeforeRouteLeave aktif.
  const wrapper = mount(RouterView, {
    attachTo: document.body,
    global: { plugins: [router] },
  })
  return { wrapper, router }
}

describe('ProfilePage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('renders the identity card without inputs by default', async () => {
    const { wrapper } = await mountPage()
    expect(wrapper.text()).toContain('Budi')
    expect(wrapper.text()).toContain('@budi')
    expect(wrapper.text()).toContain('Owner')
    expect(wrapper.text()).toContain('Edit profil')
    expect(wrapper.find('input[name="name"]').exists()).toBe(false)
  })

  it('shows an add prompt for empty fields', async () => {
    const { wrapper } = await mountPage()
    expect(wrapper.text()).toContain('Tambahkan jabatan')
  })

  it('switches to edit mode on Edit profil', async () => {
    const { wrapper } = await mountPage()
    const btn = wrapper.findAll('button').find((b) => b.text() === 'Edit profil')!
    await btn.trigger('click')
    expect(wrapper.find('input[name="name"]').exists()).toBe(true)
  })

  it('opens edit mode from an add prompt', async () => {
    const { wrapper } = await mountPage()
    const btn = wrapper.findAll('button').find((b) => b.text().includes('Tambahkan jabatan'))!
    await btn.trigger('click')
    expect(wrapper.find('input[name="jobTitle"]').exists()).toBe(true)
  })

  it('asks to discard when cancelling a dirty form', async () => {
    const { wrapper } = await mountPage()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Edit profil')!
      .trigger('click')
    await wrapper.find('input[name="name"]').setValue('Budi Santoso')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Batal')!
      .trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('Buang perubahan?')
    wrapper.unmount()
  })

  it('cancels immediately when the form is clean', async () => {
    const { wrapper } = await mountPage()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Edit profil')!
      .trigger('click')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Batal')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.find('input[name="name"]').exists()).toBe(false)
    expect(document.body.textContent).not.toContain('Buang perubahan?')
  })

  it('blocks route leave while dirty', async () => {
    const { wrapper, router } = await mountPage()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Edit profil')!
      .trigger('click')
    await wrapper.find('input[name="name"]').setValue('Budi Santoso')
    await router.push('/other')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/app/profile')
    expect(document.body.textContent).toContain('Buang perubahan?')
    wrapper.unmount()
  })

  it('lets logout navigation pass while dirty (session already cleared)', async () => {
    const { wrapper, router } = await mountPage()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Edit profil')!
      .trigger('click')
    await wrapper.find('input[name="name"]').setValue('Budi Santoso')
    useAuthStore().user = null
    await router.replace({ name: 'login' })
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('login')
    expect(document.body.textContent).not.toContain('Buang perubahan?')
    wrapper.unmount()
  })

  it('continues to the held destination when discarding', async () => {
    const { wrapper, router } = await mountPage()
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Edit profil')!
      .trigger('click')
    await wrapper.find('input[name="name"]').setValue('Budi Santoso')
    await router.push('/other')
    await flushPromises()
    const discard = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Buang',
    ) as HTMLButtonElement
    discard.click()
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/other')
    wrapper.unmount()
  })
})
