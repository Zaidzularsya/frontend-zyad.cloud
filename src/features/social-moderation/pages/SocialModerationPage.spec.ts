import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  ModerationQueueItem,
  ModerationTarget,
  QuarantineItem,
  SocialStorageUsage,
} from '@/features/social-moderation/types'
import { useAuthStore } from '@/stores/auth.store'

const route = reactive<{ query: Record<string, string> }>({ query: {} })
const routerReplace = vi.fn()
vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ replace: routerReplace }),
}))

const queueItems = ref<ModerationQueueItem[]>([])
const storage = ref<SocialStorageUsage | null>(null)
const target = ref<ModerationTarget | null>(null)
const quarantineItems = ref<QuarantineItem[]>([])
const act = vi.fn()
const purge = vi.fn()
const requestedTarget = vi.fn<(type: () => unknown, id: () => unknown) => void>()

function infinite<T>(items: { value: T[] }) {
  return {
    data: ref({ pages: [{ items: items.value, next_cursor: null }] }),
    isLoading: ref(false),
    isError: ref(false),
    hasNextPage: ref(false),
    isFetchingNextPage: ref(false),
    fetchNextPage: vi.fn(),
  }
}

vi.mock('@/features/social-moderation/api/moderation.queries', () => ({
  useModerationQueueQuery: () => infinite(queueItems),
  useQuarantineQuery: () => infinite(quarantineItems),
  useModerationStorageQuery: () => ({ data: ref(storage.value), isLoading: ref(false) }),
  useModerationSummaryQuery: () => ({ data: ref({ open_reports: 2, hidden_pending_review: 1 }) }),
  useModerationTargetQuery: (type: () => unknown, id: () => unknown) => {
    requestedTarget(type, id)
    return { data: ref(target.value), isLoading: ref(false), isError: ref(false) }
  },
  useModerationActionMutation: () => ({ mutateAsync: act, isPending: ref(false) }),
  usePurgeQuarantinedPostMutation: () => ({ mutateAsync: purge, isPending: ref(false) }),
  useUserQuotaQuery: () => ({ data: ref(null), isLoading: ref(false) }),
  useSetUserQuotaMutation: () => ({ mutateAsync: vi.fn(), isPending: ref(false) }),
  useSocialSettingsQuery: () => ({
    data: ref({ post_edit_window_minutes: 0, updated_by: null, updated_at: null }),
    isLoading: ref(false),
    isError: ref(false),
  }),
  useSetSocialSettingsMutation: () => ({ mutateAsync: vi.fn(), isPending: ref(false) }),
  usePostRevisionsQuery: () => ({ data: ref([]), isLoading: ref(false), isError: ref(false) }),
}))

vi.mock('@/features/social-moderation/api/moderation.api', () => ({
  moderationApi: { mediaBlob: vi.fn().mockResolvedValue(new Blob(['x'])) },
}))

import { moderationApi } from '@/features/social-moderation/api/moderation.api'
import SocialModerationPage from './SocialModerationPage.vue'

const queueItem = (over: Partial<ModerationQueueItem> = {}): ModerationQueueItem => ({
  target_type: 'post',
  target_id: 'p1',
  target: {
    excerpt: 'Jual obat murah',
    author: { id: 'u1', name: 'Budi', username: 'budi' },
    moderation_state: 'hidden_pending_review',
    photo_count: 1,
  },
  report_count: 3,
  reasons: { spam: 3 },
  latest_report_at: '2026-12-01T10:00:00Z',
  ...over,
})

const detail = (over: Partial<ModerationTarget> = {}): ModerationTarget => ({
  target_type: 'post',
  target_id: 'p1',
  body: 'Jual obat murah',
  author: { id: 'u1', name: 'Budi', username: 'budi' },
  page: null,
  post_id: null,
  moderation_state: 'hidden_pending_review',
  deleted_by_author: false,
  photos: [{ id: 'm1', kind: 'photo', width: 100, height: 100, quarantine_state: 'none' }],
  reports: [
    {
      id: 'r1',
      reporter_id: 'u2',
      reporter_name: 'Sari',
      reason: 'spam',
      note: null,
      status: 'open',
      created_at: '2026-12-01T10:00:00Z',
      resolved_at: null,
      resolution_note: null,
    },
  ],
  history: [],
  ...over,
})

const quarantineItem = (): QuarantineItem => ({
  post_id: 'p9',
  author: { id: 'u1', name: 'Budi', username: 'budi' },
  deleted_by: 'moderator',
  deleted_at: '2026-12-01T10:00:00Z',
  file_count: 2,
  total_bytes: 2048,
  state: 'quarantined',
})

function grant(...permissions: string[]) {
  const auth = useAuthStore()
  auth.user = { permissions } as never
}

function mountPage() {
  return mount(SocialModerationPage, { attachTo: document.body })
}

describe('SocialModerationPage', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    document.body.innerHTML = ''
    route.query = {}
    routerReplace.mockReset()
    requestedTarget.mockReset()
    act.mockReset().mockResolvedValue(undefined)
    purge.mockReset().mockResolvedValue({ requested: 2, skipped: 0 })
    queueItems.value = [queueItem()]
    quarantineItems.value = [quarantineItem()]
    storage.value = {
      active_bytes: 100,
      quarantine_bytes: 50,
      total_bytes: 150,
      cap_bytes: 1000,
      percent: 15,
    }
    target.value = detail()
    URL.createObjectURL = vi.fn(() => 'blob:fake')
    URL.revokeObjectURL = vi.fn()
    grant('platform.social.moderate')
  })

  it('renders the report queue from the API', async () => {
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.text()).toContain('Jual obat murah')
    expect(wrapper.text()).toContain('Budi')
    expect(wrapper.text()).toContain('3 laporan')
  })

  it('does not let a moderation action be sent without a reason', async () => {
    route.query = { target: 'post:p1' }
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('[data-test="action-remove-post"]').trigger('click')
    const confirm = document.body.querySelector<HTMLButtonElement>('[data-test="dialog-confirm"]')!
    expect(confirm.disabled).toBe(true)
    confirm.click()
    expect(act).not.toHaveBeenCalled()

    const reason = document.body.querySelector<HTMLTextAreaElement>('[data-test="dialog-reason"]')!
    reason.value = '  Spam judi online  '
    reason.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(confirm.disabled).toBe(false)
    confirm.click()
    await flushPromises()
    expect(act).toHaveBeenCalledWith({
      kind: 'remove-post',
      id: 'p1',
      reason: 'Spam judi online',
    })
  })

  it('shows the post edit window setting on the settings tab', async () => {
    const wrapper = mountPage()
    await wrapper.get('[data-test="tab-settings"]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Batas waktu edit postingan')
    expect(wrapper.get('[data-test="edit-window-status"]').text()).toContain('Tanpa batas')
  })

  it('hides permanent delete without the purge permission', async () => {
    const wrapper = mountPage()
    await wrapper.get('[data-test="tab-quarantine"]').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Budi')
    expect(wrapper.find('[data-test="purge-p9"]').exists()).toBe(false)
  })

  it('shows permanent delete with the purge permission and requires typing HAPUS', async () => {
    grant('platform.social.moderate', 'platform.social.purge')
    const wrapper = mountPage()
    await wrapper.get('[data-test="tab-quarantine"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-test="purge-p9"]').trigger('click')

    const reason = document.body.querySelector<HTMLTextAreaElement>('[data-test="dialog-reason"]')!
    reason.value = 'Konten ilegal'
    reason.dispatchEvent(new Event('input'))
    await flushPromises()
    const confirm = document.body.querySelector<HTMLButtonElement>('[data-test="dialog-confirm"]')!
    expect(confirm.disabled).toBe(true)

    const phrase = document.body.querySelector<HTMLInputElement>('[data-test="dialog-phrase"]')!
    phrase.value = 'HAPUS'
    phrase.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(confirm.disabled).toBe(false)
    confirm.click()
    await flushPromises()
    expect(purge).toHaveBeenCalledWith({ postId: 'p9', reason: 'Konten ilegal' })
  })

  it.each([
    [15, 'ok'],
    [80, 'warn'],
    [89.9, 'warn'],
    [90, 'danger'],
    [null, 'none'],
  ])('colours the storage bar at %s percent as %s', async (percent, level) => {
    storage.value = { ...storage.value!, percent }
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.get('[data-test="storage-bar"]').attributes('data-level')).toBe(level)
  })

  it('hides dismiss for an auto-hidden post but keeps restore and remove', async () => {
    route.query = { target: 'post:p1' }
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.find('[data-test="action-dismiss"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="action-restore-post"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="action-remove-post"]').exists()).toBe(true)
  })

  it('offers dismiss for a visible reported post', async () => {
    target.value = detail({ moderation_state: 'visible' })
    route.query = { target: 'post:p1' }
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.find('[data-test="action-dismiss"]').exists()).toBe(true)
  })

  it.each([
    ['active', true, false],
    ['suspended', false, true],
  ])('for a %s user target shows a single suspend action', async (state, suspend, unsuspend) => {
    target.value = detail({ target_type: 'user', target_id: 'u1', moderation_state: state })
    route.query = { target: 'user:u1' }
    const wrapper = mountPage()
    await flushPromises()
    expect(wrapper.find('[data-test="action-suspend"]').exists()).toBe(suspend)
    expect(wrapper.find('[data-test="action-unsuspend"]').exists()).toBe(unsuspend)
  })

  it('does not promise that purged photos come back on restore', async () => {
    route.query = { target: 'post:p1' }
    const wrapper = mountPage()
    await flushPromises()
    await wrapper.get('[data-test="action-restore-post"]').trigger('click')
    expect(document.body.textContent).toContain('tidak bisa dipulihkan')
  })

  it('opens the detail directly from ?target=', async () => {
    route.query = { target: 'post:abc' }
    mountPage()
    await flushPromises()
    const [typeGetter, idGetter] = requestedTarget.mock.calls[0]!
    expect(typeGetter()).toBe('post')
    expect(idGetter()).toBe('abc')
  })

  it('revokes photo object URLs on unmount', async () => {
    route.query = { target: 'post:p1' }
    const wrapper = mountPage()
    await flushPromises()
    expect(URL.createObjectURL).toHaveBeenCalled()
    wrapper.unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake')
  })

  it('shows a video poster and plays the MP4 on demand', async () => {
    const blob = vi.mocked(moderationApi.mediaBlob)
    blob.mockClear()
    target.value = detail({
      photos: [{ id: 'v1', kind: 'video', width: 720, height: 1280, quarantine_state: 'none' }],
    })
    route.query = { target: 'post:p1' }
    const wrapper = mountPage()
    await flushPromises()
    expect(blob).toHaveBeenCalledWith('v1', 'thumb')
    expect(wrapper.find('img[alt="Poster video dalam laporan"]').exists()).toBe(true)
    expect(wrapper.find('video').exists()).toBe(false)
    await wrapper.find('[data-test="play-video-v1"]').trigger('click')
    await flushPromises()
    expect(blob).toHaveBeenCalledWith('v1', 'large')
    expect(wrapper.find('video').attributes('src')).toBe('blob:fake')
  })
})
