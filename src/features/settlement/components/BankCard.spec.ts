import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BankCard from './BankCard.vue'
import BankLogo from './BankLogo.vue'

const props = {
  bankCode: 'BCA',
  bankName: 'Bank Central Asia',
  accountNumber: '******7890',
  holderName: 'budi santoso',
  state: 'verified' as const,
}

describe('BankCard', () => {
  it('renders uppercase holder with a title and the masked number', () => {
    const w = mount(BankCard, { props })
    const holder = w.get('[data-testid="holder"]')
    expect(holder.text()).toBe('BUDI SANTOSO')
    expect(holder.attributes('title')).toBe('budi santoso')
    expect(w.text()).toContain('•••• 7890')
  })

  it('dims the card when pending', () => {
    const w = mount(BankCard, { props: { ...props, state: 'pending' } })
    expect(w.classes()).toContain('opacity-70')
    expect(w.classes()).toContain('saturate-50')
  })

  it('does not dim a verified card and renders slots', () => {
    const w = mount(BankCard, {
      props,
      slots: { badge: '<span id="b">B</span>', actions: '<button id="a">A</button>' },
    })
    expect(w.classes()).not.toContain('opacity-70')
    expect(w.find('#b').exists()).toBe(true)
    expect(w.find('#a').exists()).toBe(true)
  })

  it('applies the brand gradient via style', () => {
    const w = mount(BankCard, { props })
    expect(w.attributes('style')).toContain('135deg')
  })
})

describe('BankCard text and logo', () => {
  it('passes the bank code to BankLogo', () => {
    const w = mount(BankCard, { props })
    expect(w.getComponent(BankLogo).props('code')).toBe('BCA')
    expect(w.getComponent(BankLogo).props('bankName')).toBe('Bank Central Asia')
  })

  it('uses dark text on light brands and white text on dark brands', () => {
    expect(mount(BankCard, { props: { ...props, bankCode: 'JAGO' } }).classes()).toContain(
      'text-gray-900',
    )
    expect(mount(BankCard, { props }).classes()).toContain('text-white')
  })
})

describe('BankCard text opacity', () => {
  it.each(['BCA', 'BSI', 'JAGO'])('%s: no opacity modifiers on card content', (bankCode) => {
    const w = mount(BankCard, {
      props: { ...props, bankCode },
      slots: { badge: '<span>B</span>', actions: '<button>A</button>' },
    })
    const inner = w.element.querySelectorAll('*')
    for (const el of inner) {
      // BankLogo plate has its own fixed colours; only card text/icons are in scope.
      if (el.closest('[data-bank-logo]')) continue
      expect(el.getAttribute('class') ?? '').not.toMatch(/(^|\s)(text-\S+\/\d+|opacity-\d+)/)
    }
  })
})

describe('BankLogo', () => {
  it('renders an img with alt for a bank that has a logo', () => {
    const w = mount(BankLogo, { props: { code: 'BCA', bankName: 'Bank Central Asia' } })
    expect(w.get('img').attributes('alt')).toBe('Logo Bank Central Asia')
  })

  it('falls back to the monogram after an image error', async () => {
    const w = mount(BankLogo, { props: { code: 'BCA', bankName: 'Bank Central Asia' } })
    await w.get('img').trigger('error')
    expect(w.find('img').exists()).toBe(false)
    expect(w.text()).toBe('BCA')
  })

  it('shows the monogram for a bank without a logo', () => {
    const w = mount(BankLogo, { props: { code: 'XYZ', bankName: 'Bank X' } })
    expect(w.find('img').exists()).toBe(false)
    expect(w.text()).toBe('XYZ')
  })
})
