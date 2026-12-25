import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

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

import CompanyProfilePage from './CompanyProfilePage.vue'

describe('CompanyProfilePage', () => {
  beforeEach(() => {
    httpGetMock.mockReset()
    submitPublicFormMock.mockReset()
    document.head.querySelectorAll('script[data-zyad-seo-ld]').forEach((el) => el.remove())

    httpGetMock.mockResolvedValue({ data: { data: { forms: [{ id: 'form-company-1' }] } } })
    submitPublicFormMock.mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.clearAllMocks()
    document.head.querySelectorAll('script[data-zyad-seo-ld]').forEach((el) => el.remove())
  })

  it('switches architecture tracks, proof layers, engagement models, FAQs, and injects host-aware SEO schema', async () => {
    const wrapper = mount(CompanyProfilePage, {
      global: { stubs: { Transition: { template: '<div><slot /></div>' } } },
    })
    await flushPromises()

    // Emits section header mode so MarketingLayout does not stack a second navbar
    expect(wrapper.emitted('landing-header-mode')?.[0]).toEqual(['section'])

    // Real company identity & zero outdated email
    expect(wrapper.text()).toContain('PT Zyad Technovation Indonesia')
    expect(wrapper.text()).toContain('1707240085533')
    expect(wrapper.text()).toContain('yulianto@zyad.cloud')
    expect(wrapper.text()).not.toContain('yulianto.personal@outlook.com')

    // Hero interactive architecture track switch
    const archTab = wrapper
      .findAll('.cp-tab[role="tab"]')
      .find((b) => b.text().includes('Arsitektur Sistem'))
    expect(archTab).toBeTruthy()
    await archTab!.trigger('click')
    expect(wrapper.text()).toContain('Perancangan arsitektur, isolasi data multi-tenant')

    // Zyad Cloud production proof layer switch
    const opsTab = wrapper
      .findAll('.cp-proof-tab[role="tab"]')
      .find((b) => b.text().includes('Stack & Operasional'))
    expect(opsTab).toBeTruthy()
    await opsTab!.trigger('click')
    expect(wrapper.text()).toContain('Lingkungan staging dan produksi terpisah')

    // Engagement model selection updates the brief form select
    const engageButtons = wrapper.findAll('.cp-engage-row button')
    expect(engageButtons.length).toBe(4)
    await engageButtons[1]!.trigger('click')
    const selects = wrapper.findAll('form.cp-form select')
    expect((selects[1]!.element as HTMLSelectElement).value).toBe('Freelance / Dedicated Sprint')

    // FAQ accordion toggle
    const faqButtons = wrapper.findAll('.cp-faq-btn')
    expect(faqButtons.length).toBe(5)
    expect(faqButtons[0]!.attributes('aria-expanded')).toBe('true')
    await faqButtons[2]!.trigger('click')
    expect(faqButtons[2]!.attributes('aria-expanded')).toBe('true')
    expect(faqButtons[0]!.attributes('aria-expanded')).toBe('false')

    // Host-aware SEO metadata & structured data injected
    expect(document.title).toContain('Jasa IT Solution, System Development')
    expect(document.querySelector('meta[property="og:image"]')?.getAttribute('content')).toMatch(
      /\/branding\/og-perusahaan\.png$/,
    )
    const ldScripts = Array.from(document.head.querySelectorAll('script[data-zyad-seo-ld]')).map(
      (el) => JSON.parse(el.textContent || '{}')['@type'],
    )
    expect(ldScripts).toEqual(
      expect.arrayContaining(['ProfessionalService', 'FAQPage', 'BreadcrumbList']),
    )
  })

  it('validates empty project brief and submits valid brief to platform CRM form', async () => {
    const wrapper = mount(CompanyProfilePage)
    await flushPromises()

    await wrapper.find('form.cp-form').trigger('submit.prevent')
    expect(wrapper.text()).toContain('Nama lengkap wajib diisi.')
    expect(wrapper.text()).toContain('Nomor WhatsApp wajib diisi.')
    expect(wrapper.text()).toContain('Masukkan alamat email yang valid.')
    expect(wrapper.text()).toContain('Tuliskan gambaran singkat proyek')
    expect(submitPublicFormMock).not.toHaveBeenCalled()

    await wrapper.find('input[autocomplete="name"]').setValue('Budi Santoso')
    await wrapper.find('input[autocomplete="tel"]').setValue('081234567890')
    await wrapper.find('input[autocomplete="email"]').setValue('budi@nusatech.co.id')
    await wrapper.find('input[autocomplete="organization"]').setValue('PT Nusa Tech')
    await wrapper
      .find('form.cp-form textarea')
      .setValue('Butuh arsitektur dan development portal billing multi-cabang berbasis Go & Vue.')
    await wrapper.find('.cp-consent input[type="checkbox"]').setValue(true)

    await wrapper.find('form.cp-form').trigger('submit.prevent')
    await flushPromises()

    expect(submitPublicFormMock).toHaveBeenCalledTimes(1)
    expect(submitPublicFormMock.mock.calls[0]?.[0]).toBe('form-company-1')
    expect(submitPublicFormMock.mock.calls[0]?.[1]?.fields?.message).toContain(
      '[IT Solution Brief]',
    )
    expect(wrapper.text()).toContain('Brief proyek Anda sudah kami terima')
  })
})
