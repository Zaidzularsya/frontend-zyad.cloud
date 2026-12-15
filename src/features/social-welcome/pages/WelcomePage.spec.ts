import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const { fetchAppLinks } = vi.hoisted(() => ({ fetchAppLinks: vi.fn() }))
vi.mock('../api', () => ({ fetchAppLinks }))

import WelcomePage from './WelcomePage.vue'

async function mountPage() {
  const w = mount(WelcomePage, {
    global: {
      plugins: [
        [
          VueQueryPlugin,
          { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
        ],
      ],
    },
  })
  await flushPromises()
  return w
}

describe('WelcomePage', () => {
  beforeEach(() => fetchAppLinks.mockReset())

  it('shows the coming-soon text and no download button when both links are null', async () => {
    fetchAppLinks.mockResolvedValue({ android_url: null, ios_url: null })
    const w = await mountPage()
    expect(w.text()).toContain('Akun Anda siap.')
    expect(w.text()).toContain(
      'Aplikasi Zyad segera hadir di Play Store dan App Store. Kami kabari lewat email.',
    )
    expect(w.findAll('a')).toHaveLength(0)
  })

  it('shows the Android button with the given href', async () => {
    fetchAppLinks.mockResolvedValue({ android_url: 'https://play.test/zyad', ios_url: null })
    const w = await mountPage()
    const a = w.find('a')
    expect(a.text()).toContain('Unduh untuk Android')
    expect(a.attributes('href')).toBe('https://play.test/zyad')
    expect(w.text()).not.toContain('segera hadir')
    expect(w.text()).not.toContain('Unduh untuk iPhone')
  })

  it('shows the iPhone button when ios_url is set', async () => {
    fetchAppLinks.mockResolvedValue({ android_url: null, ios_url: 'https://apps.test/zyad' })
    const w = await mountPage()
    const a = w.find('a')
    expect(a.text()).toContain('Unduh untuk iPhone')
    expect(a.attributes('href')).toBe('https://apps.test/zyad')
  })
})
