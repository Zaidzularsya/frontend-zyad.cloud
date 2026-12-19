import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { isConsoleDummyEnabled } from '../dummy/flag'
import DummyDataBadge from './DummyDataBadge.vue'

describe('DummyDataBadge', () => {
  it('merender "Data contoh" dengan title yang memuat pendingId', () => {
    const w = mount(DummyDataBadge, { props: { pendingId: 'P-07' } })
    expect(w.text()).toContain('Data contoh')
    expect(w.attributes('title')).toBe('Belum terhubung ke API (P-07)')
  })
})

describe('isConsoleDummyEnabled', () => {
  it('nonaktif bila env tidak di-set', () => {
    expect(isConsoleDummyEnabled({})).toBe(false)
  })
  it('hanya nilai "true" yang mengaktifkan', () => {
    expect(isConsoleDummyEnabled({ VITE_CONSOLE_DUMMY_DATA: '1' })).toBe(false)
    expect(isConsoleDummyEnabled({ VITE_CONSOLE_DUMMY_DATA: '' })).toBe(false)
    expect(isConsoleDummyEnabled({ VITE_CONSOLE_DUMMY_DATA: 'TRUE' })).toBe(false)
    expect(isConsoleDummyEnabled({ VITE_CONSOLE_DUMMY_DATA: 'true' })).toBe(true)
  })
})
