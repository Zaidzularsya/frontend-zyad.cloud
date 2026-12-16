import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import TabBar from './TabBar.vue'

const tabs = [
  { key: 'a', label: 'A' },
  { key: 'b', label: 'B' },
  { key: 'c', label: 'C' },
]

function make(modelValue = 'a') {
  return mount(TabBar, { props: { tabs, modelValue, idPrefix: 'acc' }, attachTo: document.body })
}

describe('TabBar', () => {
  it('marks the active tab', () => {
    const w = make('b')
    const btns = w.findAll('[role="tab"]')
    expect(btns.map((b) => b.attributes('aria-selected'))).toEqual(['false', 'true', 'false'])
    expect(btns.map((b) => b.attributes('tabindex'))).toEqual(['-1', '0', '-1'])
    expect(btns[0]!.attributes('id')).toBe('acc-tab-a')
    expect(btns[0]!.attributes('aria-controls')).toBe('acc-panel-a')
    w.unmount()
  })

  it('wraps ArrowRight from last to first', async () => {
    const w = make('c')
    await w.findAll('[role="tab"]')[2]!.trigger('keydown', { key: 'ArrowRight' })
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['a'])
    w.unmount()
  })

  it('emits on click', async () => {
    const w = make('a')
    await w.findAll('[role="tab"]')[1]!.trigger('click')
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['b'])
    w.unmount()
  })

  it('tidak membuat scrollbar vertikal: overflow-y disembunyikan, scroll horizontal tetap', () => {
    const w = make()
    const cls = w.find('[role="tablist"]').classes()
    expect(cls).toContain('overflow-x-auto')
    expect(cls).toContain('overflow-y-hidden')
    w.unmount()
  })
})
