import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import type { EntitlementSummaryItem } from '../types'
import UsageSection from './UsageSection.vue'

const item = (over: Partial<EntitlementSummaryItem> = {}): EntitlementSummaryItem => ({
  feature_key: 'crm.max_contacts',
  module: 'crm',
  name: 'Maks. contact',
  state: 'quota',
  limit: 100,
  used: 100,
  remaining: 0,
  reset_strategy: 'never',
  at_limit: true,
  ...over,
})

describe('UsageSection', () => {
  it('renders the #pemakaian anchor, bar and "penuh" for a full quota', () => {
    const w = mount(UsageSection, { props: { items: [item()] } })
    expect(w.attributes('id')).toBe('pemakaian')
    expect(w.get('[role="progressbar"]').attributes('aria-valuenow')).toBe('100')
    expect(w.text()).toContain('100 / 100')
    expect(w.text()).toContain('penuh')
  })

  it('shows no "Tanpa batas" for limited rows without a meter and never renders "null"', () => {
    const w = mount(UsageSection, {
      props: {
        items: [
          item({
            feature_key: 'landing.max_sections_per_page',
            module: 'landing',
            used: null,
            limit: 12,
            remaining: null,
            at_limit: false,
          }),
        ],
      },
    })
    expect(w.text()).toContain('batas 12')
    expect(w.text()).not.toContain('Tanpa batas')
    expect(w.text()).not.toContain('null')
    expect(w.text()).not.toContain('Product: tanpa batas')
  })

  it('shows "Tanpa batas" for a row that truly has no limit', () => {
    const w = mount(UsageSection, {
      props: { items: [item({ used: 7, limit: null, remaining: null, at_limit: false })] },
    })
    expect(w.text()).toContain('Tanpa batas')
  })

  it('shows an empty message when no quota applies', () => {
    const w = mount(UsageSection, { props: { items: [] } })
    expect(w.find('[data-testid="usage-empty"]').exists()).toBe(true)
  })
})
