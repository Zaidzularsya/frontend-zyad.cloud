import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const summary = vi.hoisted(() => vi.fn())
const push = vi.hoisted(() => vi.fn())
const domains = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  dnsTargets: vi.fn(),
  checkSsl: vi.fn(),
}))
const landing = vi.hoisted(() => ({
  getAvailableDomains: vi.fn(),
  getAllDomainBindings: vi.fn(),
  getPages: vi.fn(),
}))

vi.mock('@/features/entitlements/api/entitlements.api', () => ({ entitlementsApi: { summary } }))
vi.mock('@/features/domains/api/domain.api', () => ({ organizationDomainService: domains }))
vi.mock('@/features/landing/shared/api/landing.api', () => ({ landingApi: landing }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {}, fullPath: '/' }),
  useRouter: () => ({ push }),
}))

import { platformHost } from '@/config/env'
import DomainManagementPage from './DomainManagementPage.vue'

const quota = (atLimit: boolean) => [
  {
    feature_key: 'domain.max_domains',
    module: 'domain',
    name: 'Maks. domain',
    state: 'quota',
    limit: 1,
    used: atLimit ? 1 : 0,
    remaining: atLimit ? 0 : 1,
    reset_strategy: 'never',
    at_limit: atLimit,
  },
]

const customDomainFeature = (state: 'unlimited' | 'hidden') => ({
  feature_key: 'landing.custom_domain',
  module: 'landing',
  name: 'Custom domain',
  state,
  reset_strategy: 'never',
  at_limit: false,
})

const existing = {
  id: 'd1',
  organization_id: 'o1',
  type: 'custom',
  canonical_host: 'tokoanda.com',
  status: 'active',
  is_primary: true,
  verification_attempts: 0,
  ssl_status: 'active',
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-10-01T00:00:00Z',
}

async function mountPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const spy = vi.spyOn(client, 'invalidateQueries')
  const w = mount(DomainManagementPage, {
    props: { mode: 'workspace', title: 'Domains', description: 'Kelola domain' },
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return { w, spy }
}

describe('DomainManagementPage quota', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    domains.list.mockResolvedValue([existing])
    domains.dnsTargets.mockResolvedValue({
      cname_target: 'domains.example.test',
      a_target: '203.0.113.10',
      tls_enabled: true,
    })
    domains.checkSsl.mockResolvedValue({ ...existing, ssl_status: 'active' })
    landing.getAvailableDomains.mockResolvedValue({ data: [] })
    landing.getAllDomainBindings.mockResolvedValue({ data: [] })
    landing.getPages.mockResolvedValue({ data: [] })
  })

  it('shows banner and upgrade button when domain quota is full', async () => {
    summary.mockResolvedValue([...quota(true), customDomainFeature('unlimited')])
    const { w } = await mountPage()
    expect(w.get('[role="status"]').text()).toContain('Kuota domain')
    expect(w.text()).not.toContain('+ Add Domain')
    await w
      .findAll('button')
      .find((b) => b.text() === 'Upgrade untuk tambah domain')!
      .trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'billing' })
  })

  it('keeps the domain list available when quota is full', async () => {
    summary.mockResolvedValue([...quota(true), customDomainFeature('unlimited')])
    const { w } = await mountPage()
    expect(w.text()).toContain('tokoanda.com')
  })

  it('shows normal add button when room', async () => {
    summary.mockResolvedValue([...quota(false), customDomainFeature('unlimited')])
    const { w } = await mountPage()
    expect(w.find('[role="status"]').exists()).toBe(false)
    await w
      .findAll('button')
      .find((b) => b.text().includes('+ Add Domain'))!
      .trigger('click')
    expect(w.text()).toContain('Pilih tipe domain')
  })

  it('shows the quota message and refreshes entitlements on a 409 create', async () => {
    summary.mockResolvedValue([...quota(false), customDomainFeature('unlimited')])
    domains.create.mockRejectedValue({
      response: { status: 409, data: { code: 'QUOTA_EXCEEDED', message: 'x' } },
    })
    const { w, spy } = await mountPage()
    await w
      .findAll('button')
      .find((b) => b.text().includes('+ Add Domain'))!
      .trigger('click')
    await w.get('input[placeholder="tokoanda.com"]').setValue('baru-domain.com')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Kuota domain paket Anda sudah penuh')
    const calls = spy.mock.calls.filter(
      ([f]) => (f as { queryKey?: unknown[] })?.queryKey?.[0] === 'entitlements',
    )
    expect(calls.length).toBeGreaterThan(0)
  })
})

describe('DomainManagementPage custom domain option', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    domains.list.mockResolvedValue([])
    domains.dnsTargets.mockResolvedValue({
      cname_target: 'domains.example.test',
      a_target: '203.0.113.10',
      tls_enabled: true,
    })
    landing.getAvailableDomains.mockResolvedValue({ data: [] })
    landing.getAllDomainBindings.mockResolvedValue({ data: [] })
    landing.getPages.mockResolvedValue({ data: [] })
  })

  async function openDrawer(w: Awaited<ReturnType<typeof mountPage>>['w']) {
    await w
      .findAll('button')
      .find((b) => b.text().includes('+ Add Domain'))!
      .trigger('click')
  }

  it('custom domain option is not rendered when landing.custom_domain is hidden', async () => {
    summary.mockResolvedValue([...quota(false), customDomainFeature('hidden')])
    const { w } = await mountPage()
    await openDrawer(w)
    const drawer = w.get('form')
    expect(drawer.find('option[value="custom"]').exists()).toBe(false)
    expect(drawer.find('input[placeholder="tokoanda.com"]').exists()).toBe(false)
    expect(drawer.find('input[placeholder="toko-anda"]').exists()).toBe(true)
    expect(drawer.text()).not.toContain('domain milik Anda sendiri')
  })

  it('submits a subdomain when custom domain is hidden', async () => {
    summary.mockResolvedValue([...quota(false), customDomainFeature('hidden')])
    domains.create.mockResolvedValue({
      challenge_type: 'auto_verified',
      domain: { ...existing, type: 'subdomain' },
    })
    const { w } = await mountPage()
    await openDrawer(w)
    await w.get('input[placeholder="toko-anda"]').setValue('tokoku')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(domains.create).toHaveBeenCalledWith(expect.objectContaining({ type: 'subdomain' }))
  })

  it('builds the subdomain under the platform domain, not the current tenant host', async () => {
    summary.mockResolvedValue([...quota(false), customDomainFeature('hidden')])
    domains.create.mockResolvedValue({
      challenge_type: 'auto_verified',
      domain: { ...existing, type: 'subdomain' },
    })
    const original = window.location
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...original, hostname: 'ethernet.zyad.cloud' },
    })
    try {
      const { w } = await mountPage()
      await openDrawer(w)
      await w.get('input[placeholder="toko-anda"]').setValue('toko-anda')
      await w.get('form').trigger('submit')
      await flushPromises()
      expect(domains.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'subdomain',
          canonical_host: `toko-anda.${platformHost}`,
        }),
      )
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original })
    }
  })

  it('custom domain option is rendered when landing.custom_domain is available', async () => {
    summary.mockResolvedValue([...quota(false), customDomainFeature('unlimited')])
    const { w } = await mountPage()
    await openDrawer(w)
    expect(w.get('form').find('option[value="custom"]').exists()).toBe(true)
    expect(w.get('form').find('input[placeholder="tokoanda.com"]').exists()).toBe(true)
  })

  it('shows dynamic DNS targets and triggers SSL check from the DNS drawer', async () => {
    summary.mockResolvedValue([...quota(false), customDomainFeature('unlimited')])
    domains.list.mockResolvedValue([{ ...existing, ssl_status: 'pending' }])
    domains.checkSsl.mockResolvedValue({ ...existing, ssl_status: 'active' })
    const { w } = await mountPage()
    const dnsBtn = w.find('button[title="DNS instruction"]')
    await dnsBtn.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('domains.example.test')
    expect(w.text()).toContain('203.0.113.10')
    expect(w.text()).not.toContain('SERVER_PUBLIC_IP')
    const sslBtn = w.findAll('button').find((b) => b.text().includes('Cek & Aktifkan SSL'))
    expect(sslBtn).toBeDefined()
    await sslBtn!.trigger('click')
    await flushPromises()
    expect(domains.checkSsl).toHaveBeenCalledWith('d1')
  })
})
