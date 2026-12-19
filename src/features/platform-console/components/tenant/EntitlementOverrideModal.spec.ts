import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const upsertEntitlement = vi.hoisted(() => vi.fn())
vi.mock('@/features/platform/api/organizations.api', async (orig) => ({
  ...(await orig<typeof import('@/features/platform/api/organizations.api')>()),
  platformOrganizationsApi: { upsertEntitlement },
}))
const success = vi.hoisted(() => vi.fn())
vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ success, error: vi.fn() }),
}))

import type { PlatformFeature } from '@/features/platform-features/api/platform-features.api'
import EntitlementOverrideModal from './EntitlementOverrideModal.vue'

const feat = (over: Partial<PlatformFeature>): PlatformFeature => ({
  id: 'f',
  feature_key: 'k',
  module: 'm',
  name: 'N',
  value_type: 'integer',
  reset_strategy: 'never',
  is_active: true,
  tenant_offerable: true,
  tenant_max: null,
  created_at: '',
  updated_at: '',
  ...over,
})
const FEATURES = [
  feat({
    id: '1',
    feature_key: 'crm.contacts',
    name: 'Kontak',
    value_type: 'integer',
    unit: 'kontak',
  }),
  feat({ id: '2', feature_key: 'landing.custom_domain', name: 'Domain', value_type: 'boolean' }),
  feat({ id: '3', feature_key: 'x.ratio', name: 'Rasio', value_type: 'decimal' }),
]

let wrapper: VueWrapper | null = null
async function mountModal() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(EntitlementOverrideModal, {
    attachTo: document.body,
    props: { open: true, tenantId: 'o1', features: FEATURES },
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return wrapper
}
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
async function set(id: string, value: string) {
  const e = el<HTMLInputElement>(id)
  e.value = value
  e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input'))
  await flushPromises()
}
async function submit() {
  document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}
const localInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

describe('EntitlementOverrideModal', () => {
  beforeEach(() => {
    upsertEntitlement.mockReset().mockResolvedValue({})
    success.mockReset()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('integer feature sends {value,limit}', async () => {
    const w = await mountModal()
    await set('eo-feature', 'crm.contacts')
    await set('eo-limit', '25')
    await set('eo-reason', 'Uji coba')
    const until = new Date(Date.now() + 86_400_000 * 3)
    await set('eo-until', localInput(until))
    await submit()
    expect(upsertEntitlement).toHaveBeenCalledWith('o1', {
      feature_key: 'crm.contacts',
      status: 'active',
      limits: { value: 25, limit: 25 },
      effective_until: new Date(localInput(until)).toISOString(),
      reason: 'Uji coba',
    })
    expect(success).toHaveBeenCalledWith('Override fitur disimpan')
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('boolean feature hides limit and sends {value,enabled}', async () => {
    await mountModal()
    await set('eo-feature', 'landing.custom_domain')
    expect(el('eo-limit')).toBeNull()
    await set('eo-status', 'inactive')
    await set('eo-reason', 'Cabut')
    await set('eo-until', localInput(new Date(Date.now() + 86_400_000 * 2)))
    await submit()
    expect(upsertEntitlement.mock.calls[0]![1].limits).toEqual({ value: false, enabled: false })
  })

  it('decimal feature option disabled', async () => {
    await mountModal()
    const opt = [...document.querySelectorAll('option')].find((o) => o.value === 'x.ratio')!
    expect(opt.disabled).toBe(true)
    expect(opt.textContent).toContain('(belum didukung)')
  })

  it('reason required: no API call', async () => {
    await mountModal()
    await set('eo-feature', 'landing.custom_domain')
    await submit()
    expect(upsertEntitlement).not.toHaveBeenCalled()
    expect(el('eo-reason-error').textContent).toContain('wajib')
  })

  it('missing effective_until: no API call', async () => {
    await mountModal()
    await set('eo-feature', 'landing.custom_domain')
    await set('eo-reason', 'x')
    await submit()
    expect(upsertEntitlement).not.toHaveBeenCalled()
    expect(el('eo-until-error').textContent).toContain('Isi tanggal berakhir')
  })

  it('past effective_until rejected', async () => {
    await mountModal()
    await set('eo-feature', 'landing.custom_domain')
    await set('eo-reason', 'x')
    await set('eo-until', localInput(new Date(Date.now() - 86_400_000)))
    await submit()
    expect(upsertEntitlement).not.toHaveBeenCalled()
    expect(el('eo-until-error').textContent).toContain('harus di masa depan')
  })

  it('future effective_until is sent as RFC3339', async () => {
    await mountModal()
    await set('eo-feature', 'landing.custom_domain')
    await set('eo-reason', 'x')
    const future = new Date(Date.now() + 86_400_000 * 2)
    await set('eo-until', localInput(future))
    await submit()
    expect(upsertEntitlement.mock.calls[0]![1].effective_until).toMatch(/Z$/)
  })

  it('422 shows server message in alert', async () => {
    upsertEntitlement.mockRejectedValue(
      Object.assign(new Error('x'), {
        response: { status: 422, data: { message: 'Batas tidak valid' } },
      }),
    )
    const w = await mountModal()
    await set('eo-feature', 'landing.custom_domain')
    await set('eo-reason', 'x')
    await set('eo-until', localInput(new Date(Date.now() + 86_400_000 * 2)))
    await submit()
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Batas tidak valid')
    expect(w.emitted('close')).toBeUndefined()
  })

  it('focuses Fitur select on open', async () => {
    await mountModal()
    expect(document.activeElement).toBe(el('eo-feature'))
  })
})
