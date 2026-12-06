import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { StorageSummary } from '../api/storage.api'
import StorageSummaryPanel from './StorageSummaryPanel.vue'

const MB = 1024 * 1024
const summary: StorageSummary = {
  used_bytes: 104 * MB,
  limit_bytes: 500 * MB,
  categories: [
    { key: 'document', count: 12, size_bytes: 60 * MB },
    { key: 'image', count: 5, size_bytes: 30 * MB },
    { key: 'video', count: 0, size_bytes: 0 },
    { key: 'audio', count: 1, size_bytes: 4 * MB },
    { key: 'archive', count: 0, size_bytes: 0 },
  ],
  landing_media: { count: 3, size_bytes: 10 * MB },
}

function mountPanel(props: Record<string, unknown> = {}) {
  return mount(StorageSummaryPanel, {
    props: {
      summary,
      limitBytes: 500 * MB,
      isFull: false,
      loading: false,
      canUpgrade: true,
      ...props,
    },
    global: {
      stubs: { RouterLink: { props: ['to'], template: '<a data-testid="upgrade"><slot /></a>' } },
    },
  })
}

describe('StorageSummaryPanel', () => {
  it('labels the gauge with used and limit', () => {
    const label = mountPanel().find('[data-testid="gauge"]').attributes('aria-label')
    expect(label).toContain('104.0 MB dari 500.0 MB')
  })

  it('says tanpa batas when there is no limit', () => {
    const label = mountPanel({ limitBytes: undefined, summary: { ...summary, limit_bytes: null } })
      .find('[data-testid="gauge"]')
      .attributes('aria-label')
    expect(label).toContain('tanpa batas')
  })

  it('prefixes the gauge label with Kuota penuh when full and never says tanpa batas', () => {
    expect(mountPanel({ isFull: true }).get('[data-testid="gauge"]').attributes('aria-label')).toBe(
      'Kuota penuh, 104.0 MB dari 500.0 MB terpakai',
    )
    const noLimit = mountPanel({
      isFull: true,
      limitBytes: undefined,
      summary: { ...summary, limit_bytes: null },
    })
      .get('[data-testid="gauge"]')
      .attributes('aria-label')
    expect(noLimit).toBe('Kuota penuh, 104.0 MB terpakai')
    expect(noLimit).not.toContain('tanpa batas')
  })

  it('respects reduced motion on the skeleton and focuses the scroll list visibly', () => {
    const skeleton = mountPanel({ loading: true }).get('[data-testid="summary-skeleton"]')
    for (const el of skeleton.findAll('.animate-pulse')) {
      expect(el.classes()).toContain('motion-reduce:animate-none')
    }
    const list = mountPanel().get('ul[tabindex="0"]')
    expect(list.classes().join(' ')).toContain('focus-visible:outline-2')
  })

  it('uses "Upgrade plan" for the upgrade link', () => {
    expect(mountPanel().get('[data-testid="upgrade"]').text()).toBe('Upgrade plan')
  })

  it('turns the gauge fill red only when full', () => {
    expect(mountPanel().find('[data-testid="gauge-fill"]').classes().join(' ')).not.toContain('red')
    expect(
      mountPanel({ isFull: true }).find('[data-testid="gauge-fill"]').classes().join(' '),
    ).toContain('red')
  })

  it('hides the upgrade link when canUpgrade is false', () => {
    expect(mountPanel().find('[data-testid="upgrade"]').exists()).toBe(true)
    expect(mountPanel({ canUpgrade: false }).find('[data-testid="upgrade"]').exists()).toBe(false)
  })

  it('still lists categories with zero files', () => {
    const text = mountPanel().text()
    expect(text).toContain('Video')
    expect(text).toContain('Arsip')
  })

  it('shows skeleton while loading', () => {
    const wrapper = mountPanel({ summary: undefined, loading: true })
    expect(wrapper.find('[data-testid="summary-skeleton"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="gauge"]').exists()).toBe(false)
  })
})
