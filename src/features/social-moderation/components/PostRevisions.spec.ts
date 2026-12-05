import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'

const revisions = ref<
  {
    revision: number
    body: string
    media_ids: string[]
    edited_by: string | null
    created_at: string
  }[]
>([])

vi.mock('@/features/social-moderation/api/moderation.queries', () => ({
  usePostRevisionsQuery: () => ({ data: revisions, isLoading: ref(false), isError: ref(false) }),
}))

import PostRevisions from './PostRevisions.vue'

describe('PostRevisions', () => {
  it('renders nothing when the post was never edited', async () => {
    revisions.value = []
    const wrapper = mount(PostRevisions, { props: { postId: 'p1' } })
    await flushPromises()
    expect(wrapper.find('[data-test="post-revisions"]').exists()).toBe(false)
  })

  it('lists earlier versions with their text and photo count', async () => {
    revisions.value = [
      {
        revision: 1,
        body: 'versi awal',
        media_ids: ['m1', 'm2'],
        edited_by: 'u1',
        created_at: '2026-12-05T03:00:00Z',
      },
      {
        revision: 2,
        body: '',
        media_ids: ['m3'],
        edited_by: 'u1',
        created_at: '2026-12-05T04:00:00Z',
      },
    ]
    const wrapper = mount(PostRevisions, { props: { postId: 'p1' } })
    await flushPromises()
    const items = wrapper.findAll('[data-test="post-revision"]')
    expect(items).toHaveLength(2)
    expect(items[0]!.text()).toContain('versi awal')
    expect(items[0]!.text()).toContain('2 foto')
    expect(items[1]!.text()).toContain('(tanpa teks)')
  })
})
