import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { ModerationQueueItem } from '@/features/social-moderation/types'

import ReportTargetList from './ReportTargetList.vue'

const item = (over: Partial<ModerationQueueItem> = {}): ModerationQueueItem => ({
  target_type: 'post',
  target_id: 'p1',
  target: {
    excerpt: 'Jual obat murah',
    author: { id: 'u1', name: 'Budi', username: 'budi' },
    moderation_state: 'visible',
    photo_count: 0,
  },
  report_count: 1,
  reasons: { spam: 1 },
  latest_report_at: '2026-12-01T10:00:00Z',
  ...over,
})

function mountList(items: ModerationQueueItem[], reason: string, hasMore: boolean) {
  return mount(ReportTargetList, {
    props: {
      items,
      filters: { status: 'open', target_type: '', reason },
      selectedKey: null,
      loading: false,
      hasMore,
      loadingMore: false,
    },
  })
}

describe('ReportTargetList reason filter', () => {
  it('shows matching rows and the note when more pages exist', () => {
    const wrapper = mountList([item()], 'spam', true)
    expect(wrapper.text()).toContain('Jual obat murah')
    expect(wrapper.text()).toContain('hanya menyaring laporan yang sudah dimuat')
    expect(wrapper.findAll('ul')).toHaveLength(1)
  })

  it('renders no list in the empty state', () => {
    const wrapper = mountList([item()], 'fraud', true)
    expect(wrapper.text()).toContain('Belum ada di laporan yang sudah dimuat')
    expect(wrapper.find('ul').exists()).toBe(false)
  })
})
