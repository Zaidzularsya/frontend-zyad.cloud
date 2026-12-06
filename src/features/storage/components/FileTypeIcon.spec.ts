import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { FileIconKey } from '../utils/fileTypes'
import FileTypeIcon from './FileTypeIcon.vue'

const KEYS: FileIconKey[] = [
  'pdf',
  'doc',
  'xls',
  'ppt',
  'image',
  'video',
  'audio',
  'zip',
  'generic',
]

describe('FileTypeIcon', () => {
  it('renders a distinct aria-hidden svg for every icon key', () => {
    const glyphs = KEYS.map((iconKey) => {
      const wrapper = mount(FileTypeIcon, { props: { iconKey } })
      const svg = wrapper.find('svg')
      expect(svg.exists()).toBe(true)
      expect(svg.attributes('aria-hidden')).toBe('true')
      return wrapper.find('[data-glyph]').html()
    })
    expect(new Set(glyphs).size).toBe(KEYS.length)
  })

  it('applies the requested size', () => {
    const wrapper = mount(FileTypeIcon, { props: { iconKey: 'pdf', size: 48 } })
    expect(wrapper.find('svg').attributes('width')).toBe('48')
  })

  it('shows the extension label only when showLabel is set', () => {
    expect(
      mount(FileTypeIcon, { props: { iconKey: 'pdf' } })
        .find('span > span')
        .exists(),
    ).toBe(false)
    const labelled = mount(FileTypeIcon, { props: { iconKey: 'pdf', showLabel: true } })
    expect(labelled.find('span > span').text()).toBe('PDF')
  })
})
