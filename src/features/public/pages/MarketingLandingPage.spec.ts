import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

const mockQuery = vi.hoisted(() => ({ value: {} as Record<string, string> }))

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: () => ({ query: mockQuery.value }),
}))

vi.mock('@/config/env', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/config/env')>()),
  platformHost: 'zyad.cloud',
}))

import MarketingLandingPage from './MarketingLandingPage.vue'

const DynamicStub = {
  name: 'DynamicLandingPage',
  props: ['slug', 'home'],
  template: '<div data-test="dynamic-landing" />',
}

const FlagshipStub = {
  name: 'ZyadIspLandingPage',
  template: '<div data-test="flagship-isp" />',
}

function setHostname(hostname: string) {
  vi.stubGlobal('location', { ...window.location, hostname })
}

function mountPage() {
  return mount(MarketingLandingPage, {
    global: {
      stubs: {
        DynamicLandingPage: DynamicStub,
        ZyadIspLandingPage: FlagshipStub,
      },
    },
  })
}

describe('MarketingLandingPage', () => {
  afterEach(() => {
    mockQuery.value = {}
    vi.unstubAllGlobals()
  })

  it('renders the handcrafted ISP flagship page on the platform host by default', () => {
    setHostname('zyad.cloud')
    const wrapper = mountPage()
    expect(wrapper.find('[data-test="flagship-isp"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="dynamic-landing"]').exists()).toBe(false)
  })

  it('falls back to CMS home mode on the platform host when ?cms=1 is set', () => {
    setHostname('zyad.cloud')
    mockQuery.value = { cms: '1' }
    const wrapper = mountPage()
    expect(wrapper.find('[data-test="flagship-isp"]').exists()).toBe(false)
    const props = wrapper.findComponent(DynamicStub).props()
    expect(props.home).toBe(true)
    expect(props.slug).toBeUndefined()
  })

  it('resolves by host via DynamicLandingPage on tenant domains', () => {
    setHostname('toko.example.com')
    const wrapper = mountPage()
    expect(wrapper.find('[data-test="flagship-isp"]').exists()).toBe(false)
    const props = wrapper.findComponent(DynamicStub).props()
    expect(props.home).toBeFalsy()
    expect(props.slug).toBeUndefined()
  })
})
