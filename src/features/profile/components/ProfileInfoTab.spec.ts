import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import ProfileInfoTab from '@/features/profile/components/ProfileInfoTab.vue'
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
  return mount(ProfileInfoTab, { props: { me } })
}

describe('ProfileInfoTab', () => {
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
    await vi.waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Profil berhasil disimpan.'))
    await wrapper.setProps({ me: { ...me, name: 'Budi Santoso' } })
    await wrapper.find('form').trigger('submit')
    await vi.waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Tidak ada perubahan.'))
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
    const wrapper = mountTab()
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
})
