import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const listListingsMock = vi.fn()
const httpGetMock = vi.fn()
const submitPublicFormMock = vi.fn()

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn() }),
  RouterLink: {
    name: 'RouterLink',
    props: ['to'],
    template: "<a :href=\"typeof to === 'string' ? to : '#'\"><slot /></a>",
  },
}))

vi.mock('@/features/public/api/public-catalog.api', () => ({
  publicCatalogApi: {
    listListings: (...args: unknown[]) => listListingsMock(...args),
  },
}))

vi.mock('@/lib/http', () => ({
  http: {
    get: (...args: unknown[]) => httpGetMock(...args),
  },
}))

vi.mock('@/features/landing/shared/api/landing.api', () => ({
  landingApi: {
    submitPublicForm: (...args: unknown[]) => submitPublicFormMock(...args),
  },
  SubmitFormError: class extends Error {
    status = 422
    missingFields: string[] = []
  },
}))

import ZyadIspLandingPage from './ZyadIspLandingPage.vue'

describe('ZyadIspLandingPage', () => {
  beforeEach(() => {
    listListingsMock.mockReset()
    httpGetMock.mockReset()
    submitPublicFormMock.mockReset()

    listListingsMock.mockResolvedValue([
      {
        id: 'cat-1',
        name: 'Paket RT/RW Net',
        position: 1,
        listings: [
          {
            code: 'free',
            name: 'Free',
            description: 'Untuk uji coba awal',
            order: 1,
            benefits: [{ label: 'Auto-isolir MikroTik' }],
            variants: [
              {
                product_id: 'prod-free',
                sku: 'FREE',
                charge_type: 'recurring',
                billing_frequency: 'monthly',
                payment_timing: 'prepaid',
                currency: 'IDR',
                base_price: '0',
                tax_percent: '0',
                price_with_tax: '0',
                checkout_enabled: true,
              },
            ],
          },
          {
            code: 'starter',
            name: 'Starter ISP',
            description: 'Untuk RT/RW Net berkembang',
            order: 2,
            benefits: [{ label: 'Import PPPoE otomatis' }],
            variants: [
              {
                product_id: 'prod-starter',
                sku: 'STARTER-M',
                charge_type: 'recurring',
                billing_frequency: 'monthly',
                payment_timing: 'prepaid',
                currency: 'IDR',
                base_price: '99000',
                tax_percent: '0',
                price_with_tax: '99000',
                checkout_enabled: true,
              },
            ],
          },
        ],
      },
    ])
    httpGetMock.mockResolvedValue({ data: { data: { forms: [{ id: 'form-home-1' }] } } })
    submitPublicFormMock.mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it('switches simulator stages, workflow tabs, FAQ accordions, and loads live pricing', async () => {
    const wrapper = mount(ZyadIspLandingPage, {
      global: { stubs: { Transition: { template: '<div><slot /></div>' } } },
    })
    await flushPromises()

    // Emits section header mode so MarketingLayout does not stack a second nav
    expect(wrapper.emitted('landing-header-mode')?.[0]).toEqual(['section'])

    // Live pricing loaded from publicCatalogApi
    expect(wrapper.text()).toContain('Starter ISP')
    expect(wrapper.text()).toContain('Gratis')

    // Interactive Auto-Isolir simulator step switch
    const isolirTab = wrapper.findAll('[role="tab"]').find((b) => b.text().includes('Auto-Isolir'))
    expect(isolirTab).toBeTruthy()
    await isolirTab!.trigger('click')
    expect(wrapper.text()).toContain('isolir-zyad')

    // Workflow 6-stage explorer switch
    const pppoeStep = wrapper
      .findAll('[role="tab"]')
      .find((b) => b.text().includes('Import Akun PPPoE MikroTik'))
    expect(pppoeStep).toBeTruthy()
    await pppoeStep!.trigger('click')
    expect(wrapper.text()).toContain('RouterOS v6 & v7')

    // FAQ toggle
    const faqButtons = wrapper.findAll('.isp-faq-btn')
    expect(faqButtons.length).toBeGreaterThanOrEqual(5)
    await faqButtons[1]!.trigger('click')
    expect(faqButtons[1]!.attributes('aria-expanded')).toBe('true')
  })

  it('shows validation errors on empty submit and submits valid leads to the platform form', async () => {
    const wrapper = mount(ZyadIspLandingPage)
    await flushPromises()

    await wrapper.find('form.con-form').trigger('submit.prevent')
    expect(wrapper.text()).toContain('Nama lengkap wajib diisi.')
    expect(submitPublicFormMock).not.toHaveBeenCalled()

    await wrapper.find('input[autocomplete="name"]').setValue('Andi Pratama')
    await wrapper.find('input[autocomplete="tel"]').setValue('081234567890')
    await wrapper.find('input[autocomplete="email"]').setValue('andi@contohnet.id')
    await wrapper.find('.con-consent input[type="checkbox"]').setValue(true)

    await wrapper.find('form.con-form').trigger('submit.prevent')
    await flushPromises()

    expect(submitPublicFormMock).toHaveBeenCalledTimes(1)
    expect(submitPublicFormMock.mock.calls[0]?.[0]).toBe('form-home-1')
    expect(wrapper.text()).toContain('Permintaan konsultasi Anda sudah kami terima')
  })

  it('shows explicit error state with retry when live pricing fails', async () => {
    listListingsMock.mockRejectedValueOnce(new Error('network'))
    const wrapper = mount(ZyadIspLandingPage)
    await flushPromises()

    expect(wrapper.text()).toContain('Daftar paket belum dapat dimuat dari server.')
    expect(wrapper.text()).toContain('Muat ulang harga')
  })
})
