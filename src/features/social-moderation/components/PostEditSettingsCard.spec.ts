import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mutateAsync = vi.fn()
const settings = ref<{
  post_edit_window_minutes: number
  updated_by: string | null
  updated_at: string | null
} | null>(null)

vi.mock('@/features/social-moderation/api/moderation.queries', () => ({
  useSocialSettingsQuery: () => ({ data: settings, isLoading: ref(false), isError: ref(false) }),
  useSetSocialSettingsMutation: () => ({ mutateAsync, isPending: ref(false) }),
}))

import PostEditSettingsCard from './PostEditSettingsCard.vue'

function setup() {
  return mount(PostEditSettingsCard)
}

describe('PostEditSettingsCard', () => {
  beforeEach(() => {
    mutateAsync.mockReset().mockResolvedValue(undefined)
    settings.value = { post_edit_window_minutes: 0, updated_by: null, updated_at: null }
  })

  it('shows that edits are unlimited when the window is 0', async () => {
    const wrapper = setup()
    await flushPromises()
    expect(wrapper.get('[data-test="edit-window-status"]').text()).toContain('Tanpa batas')
    expect((wrapper.get('[data-test="edit-window"]').element as HTMLInputElement).value).toBe('0')
  })

  it('saves the new window in minutes', async () => {
    const wrapper = setup()
    await flushPromises()
    await wrapper.get('[data-test="edit-window"]').setValue('15')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(mutateAsync).toHaveBeenCalledWith(15)
  })

  it('rejects negative and fractional values without calling the API', async () => {
    const wrapper = setup()
    await flushPromises()
    for (const bad of ['-1', '1.5', '']) {
      await wrapper.get('[data-test="edit-window"]').setValue(bad)
      await wrapper.get('form').trigger('submit')
      await flushPromises()
    }
    expect(mutateAsync).not.toHaveBeenCalled()
    expect(wrapper.get('[data-test="save-edit-window"]').attributes('disabled')).toBeDefined()
  })

  it('shows the active limit', async () => {
    settings.value = {
      post_edit_window_minutes: 60,
      updated_by: 'u1',
      updated_at: '2026-12-05T04:00:00Z',
    }
    const wrapper = setup()
    await flushPromises()
    expect(wrapper.get('[data-test="edit-window-status"]').text()).toContain('60 menit')
  })
})
