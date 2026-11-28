import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import UsageMeter from './UsageMeter.vue'

describe('UsageMeter', () => {
  it('renders amber progressbar at 92%', () => {
    const w = mount(UsageMeter, {
      props: { label: 'Kontak', format: '92 / 100', percent: 92, atLimit: false },
    })
    const bar = w.get('[role="progressbar"]')
    expect(bar.attributes('aria-valuenow')).toBe('92')
    expect(w.html()).toContain('amber')
  })

  it('shows "penuh" when at limit', () => {
    const w = mount(UsageMeter, {
      props: { label: 'Kontak', format: '100 / 100', percent: 100, atLimit: true },
    })
    expect(w.text()).toContain('penuh')
  })

  it('shows "Tanpa batas" only when explicitly unlimited', () => {
    const w = mount(UsageMeter, {
      props: { label: 'Kontak', format: '5', atLimit: false, unlimited: true },
    })
    expect(w.text()).toContain('Tanpa batas')
    expect(w.find('[role="progressbar"]').exists()).toBe(false)
  })

  it('shows no chip and no bar for a limited quota without usage', () => {
    const w = mount(UsageMeter, {
      props: { label: 'Kontak', format: 'batas 12', atLimit: false, unlimited: false },
    })
    expect(w.text()).toContain('batas 12')
    expect(w.text()).not.toContain('Tanpa batas')
    expect(w.find('[role="progressbar"]').exists()).toBe(false)
  })
})
