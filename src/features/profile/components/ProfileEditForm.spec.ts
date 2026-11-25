import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import ProfileEditForm from '@/features/profile/components/ProfileEditForm.vue'
import ProfileView from '@/features/profile/components/ProfileView.vue'
import type { Me } from '@/features/profile/types'

const updateMutateAsync = vi.fn().mockResolvedValue({})
const uploadMutateAsync = vi.fn().mockResolvedValue({})
const removeMutateAsync = vi.fn().mockResolvedValue({})
const toastError = vi.fn()
const toastSuccess = vi.fn()

vi.mock('@/features/profile/api/profile.queries', () => ({
  useUpdateProfileMutation: () => ({ mutateAsync: updateMutateAsync, isPending: { value: false } }),
  useUploadAvatarMutation: () => ({ mutateAsync: uploadMutateAsync, isPending: { value: false } }),
  useRemoveAvatarMutation: () => ({ mutateAsync: removeMutateAsync, isPending: { value: false } }),
}))
vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ success: toastSuccess, error: toastError }),
}))

const me: Me = {
  id: 'u1',
  name: 'Budi',
  email: 'budi@example.com',
  username: 'budi',
  phone: '',
  profile: {
    avatarUrl: '',
    bio: '',
    jobTitle: 'Dev',
    department: '',
    company: '',
    address: '',
    timezone: '',
    language: '',
  },
  hasPassword: true,
  usernameChangeAvailableAt: null,
}

function mountTab() {
  return mount(ProfileEditForm, {
    props: { me, accountRoute: 'account' },
    global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
  })
}

describe('ProfileEditForm', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows an error and skips the mutation when name is empty', async () => {
    const wrapper = mountTab()
    await wrapper.find('input[name="name"]').setValue('')
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(wrapper.text()).toContain('Nama wajib diisi'))
    expect(updateMutateAsync).not.toHaveBeenCalled()
  })

  it('keeps unsaved edits when me is refetched after an avatar change', async () => {
    const wrapper = mountTab()
    await wrapper.find('input[name="name"]').setValue('Budi Santoso')
    await wrapper.setProps({
      me: { ...me, profile: { ...me.profile, avatarUrl: 'https://x/a.png' } },
    })
    await flushPromises()
    expect((wrapper.find('input[name="name"]').element as HTMLInputElement).value).toBe(
      'Budi Santoso',
    )
  })

  it('treats saved values as the new baseline after a successful save', async () => {
    const wrapper = mountTab()
    await wrapper.find('input[name="name"]').setValue('Budi Santoso')
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Profil diperbarui'))
    await wrapper.setProps({ me: { ...me, name: 'Budi Santoso' } })
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(wrapper.emitted('saved')).toHaveLength(2))
    expect(updateMutateAsync).toHaveBeenCalledTimes(1)
    expect((wrapper.find('input[name="name"]').element as HTMLInputElement).value).toBe(
      'Budi Santoso',
    )
  })

  it('resets the form when a different user is shown', async () => {
    const wrapper = mountTab()
    await wrapper.find('input[name="name"]').setValue('Budi Santoso')
    await wrapper.setProps({ me: { ...me, id: 'u2', name: 'Siti' } })
    await flushPromises()
    expect((wrapper.find('input[name="name"]').element as HTMLInputElement).value).toBe('Siti')
  })

  it('submits only changed fields', async () => {
    const wrapper = mountTab()
    await wrapper.find('input[name="phone"]').setValue('+628123')
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(updateMutateAsync).toHaveBeenCalled())
    expect(updateMutateAsync).toHaveBeenCalledWith({ phone: '+628123' })
  })

  it('rejects avatar files that are too large or of the wrong type', async () => {
    const wrapper = mount(ProfileView, { props: { me, roleLabel: 'Owner' } })
    const input = wrapper.find('input[type="file"]')
    const setFile = async (file: File) => {
      Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
      await input.trigger('change')
      await flushPromises()
    }

    await setFile(new File(['x'], 'a.svg', { type: 'image/svg+xml' }))
    expect(wrapper.text()).toContain('JPEG, PNG, atau WebP')

    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'a.png', { type: 'image/png' })
    await setFile(big)
    expect(wrapper.text()).toContain('maksimal 2 MB')
    expect(uploadMutateAsync).not.toHaveBeenCalled()

    await setFile(new File(['x'], 'ok.png', { type: 'image/png' }))
    expect(uploadMutateAsync).toHaveBeenCalledTimes(1)
  })

  it('opens the file picker from the overlay camera button', async () => {
    const wrapper = mount(ProfileView, { props: { me, roleLabel: 'Owner' } })
    const input = wrapper.find('input[type="file"]')
    const click = vi.spyOn(input.element as HTMLInputElement, 'click')
    await wrapper.find('button[aria-label="Ganti foto"]').trigger('click')
    expect(click).toHaveBeenCalled()
  })
})
