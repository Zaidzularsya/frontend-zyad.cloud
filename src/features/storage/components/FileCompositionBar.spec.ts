import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { StorageSummary } from '../api/storage.api'
import FileCompositionBar from './FileCompositionBar.vue'

const summary = (over: Partial<StorageSummary> = {}): StorageSummary => ({
  used_bytes: 0,
  limit_bytes: null,
  categories: [],
  landing_media: { count: 0, size_bytes: 0 },
  ...over,
})

describe('FileCompositionBar', () => {
  it('draws no segments and says so when nothing is stored', () => {
    const w = mount(FileCompositionBar, { props: { summary: summary() } })
    expect(w.findAll('[data-testid^="segment-"]')).toHaveLength(0)
    expect(w.get('[role="img"]').attributes('aria-label')).toBe('Belum ada file tersimpan')
  })

  it('does not draw zero-byte segments even when used_bytes is zero', () => {
    const w = mount(FileCompositionBar, {
      props: {
        summary: summary({
          categories: [
            { key: 'document', count: 0, size_bytes: 0 },
            { key: 'image', count: 0, size_bytes: 0 },
          ],
        }),
      },
    })
    expect(w.findAll('[data-testid^="segment-"]')).toHaveLength(0)
    expect(w.find('ul').exists()).toBe(false)
  })

  it('sizes segments proportionally to the sum of segments, not used_bytes', () => {
    const w = mount(FileCompositionBar, {
      props: {
        summary: summary({
          used_bytes: 999_999, // sengaja tidak sama dengan jumlah segmen
          categories: [
            { key: 'document', count: 1, size_bytes: 300 },
            { key: 'image', count: 1, size_bytes: 100 },
            { key: 'video', count: 0, size_bytes: 0 },
          ],
          landing_media: { count: 1, size_bytes: 100 },
        }),
      },
    })
    const grow = (key: string) =>
      Number((w.get(`[data-testid="segment-${key}"]`).element as HTMLElement).style.flexGrow)
    expect(w.find('[data-testid="segment-video"]').exists()).toBe(false)
    expect(grow('document') / grow('image')).toBe(3)
    expect(grow('landing_media')).toBe(grow('image'))
  })

  it('describes the composition in the aria-label', () => {
    const w = mount(FileCompositionBar, {
      props: {
        summary: summary({
          categories: [{ key: 'document', count: 1, size_bytes: 2048 }],
          landing_media: { count: 1, size_bytes: 1024 },
        }),
      },
    })
    expect(w.get('[role="img"]').attributes('aria-label')).toBe(
      'Komposisi storage: Dokumen 2.0 KB, Media landing 1.0 KB',
    )
  })

  it('gives each segment and legend dot a light and dark colour pair', () => {
    const w = mount(FileCompositionBar, {
      props: {
        summary: summary({ categories: [{ key: 'image', count: 1, size_bytes: 10 }] }),
      },
    })
    const seg = w.get('[data-testid="segment-image"]')
    expect(seg.attributes('style')).toContain('--seg-l: #0f766e')
    expect(seg.attributes('style')).toContain('--seg-d: #5eead4')
    expect(seg.classes()).toContain('dark:bg-(--seg-d)')
  })
})
