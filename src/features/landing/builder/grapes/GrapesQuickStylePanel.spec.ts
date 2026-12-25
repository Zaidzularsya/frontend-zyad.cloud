import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

import { DEFAULT_SITE_THEME } from '@/features/landing/shared/theme/branding-theme'
import GrapesQuickStylePanel from './GrapesQuickStylePanel.vue'

describe('GrapesQuickStylePanel', () => {
  it('shows empty guidance when no element is selected', () => {
    const w = mount(GrapesQuickStylePanel, {
      props: { component: null, theme: DEFAULT_SITE_THEME },
    })
    expect(w.text()).toContain('Belum ada elemen dipilih')
  })

  it('applies quick padding and radius styles onto selected component', async () => {
    const addStyle = vi.fn()
    const comp = {
      get: (k: string) => (k === 'tagName' ? 'section' : ''),
      getStyle: () => ({}),
      addStyle,
      removeStyle: vi.fn(),
      getAttributes: () => ({}),
      addAttributes: vi.fn(),
    }
    const w = mount(GrapesQuickStylePanel, {
      props: { component: comp, theme: DEFAULT_SITE_THEME },
    })
    expect(w.text()).toContain('Bagian Halaman')
    const legaBtn = w.findAll('button').find((b) => b.text() === 'Lega')
    await legaBtn!.trigger('click')
    expect(addStyle).toHaveBeenCalledWith({ padding: '64px 24px' })

    const kapsulBtn = w.findAll('button').find((b) => b.text() === 'Kapsul')
    await kapsulBtn!.trigger('click')
    expect(addStyle).toHaveBeenCalledWith({ 'border-radius': '999px' })
  })

  it('generates WhatsApp wa.me link with normalized Indonesian phone number for <a> elements', async () => {
    const addAttributes = vi.fn()
    const comp = {
      get: (k: string) => (k === 'tagName' ? 'a' : ''),
      getStyle: () => ({}),
      addStyle: vi.fn(),
      removeStyle: vi.fn(),
      getAttributes: () => ({ href: '#' }),
      addAttributes,
    }
    const w = mount(GrapesQuickStylePanel, {
      props: { component: comp, theme: DEFAULT_SITE_THEME },
    })
    const waTab = w.findAll('button').find((b) => b.text() === 'WhatsApp')
    await waTab!.trigger('click')
    await w.get('input[placeholder="081234567890"]').setValue('0812-3456-7890')
    await w.get('input[placeholder="Halo, saya ingin konsultasi..."]').setValue('Halo Zyad')

    expect(addAttributes).toHaveBeenLastCalledWith({
      href: 'https://wa.me/6281234567890?text=Halo%20Zyad',
      target: '_blank',
      rel: 'noopener noreferrer',
    })
  })
})
