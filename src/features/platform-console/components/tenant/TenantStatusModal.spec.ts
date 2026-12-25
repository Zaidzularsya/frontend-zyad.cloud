import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const changeStatus = vi.hoisted(() => vi.fn())
vi.mock('@/features/platform/api/organizations.api', async (orig) => ({
  ...(await orig<typeof import('@/features/platform/api/organizations.api')>()),
  platformOrganizationsApi: { changeStatus },
}))
const success = vi.hoisted(() => vi.fn())
vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ success, error: vi.fn() }),
}))

import TenantStatusModal from './TenantStatusModal.vue'

let wrapper: VueWrapper | null = null
let client: QueryClient
async function mountModal() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  wrapper = mount(TenantStatusModal, {
    attachTo: document.body,
    props: { open: true, tenantId: 'o1', action: { target: 'suspended', label: 'Tangguhkan' } },
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return wrapper
}
const reason = () => document.getElementById('ts-reason') as HTMLTextAreaElement
async function setReason(v: string) {
  reason().value = v
  reason().dispatchEvent(new Event('input'))
  await flushPromises()
}
async function submit() {
  document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

describe('TenantStatusModal', () => {
  beforeEach(() => {
    changeStatus.mockReset().mockResolvedValue({})
    success.mockReset()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
  })

  it('requires reason', async () => {
    await mountModal()
    await submit()
    expect(changeStatus).not.toHaveBeenCalled()
    expect(document.getElementById('ts-reason-error')?.textContent).toContain('Alasan wajib diisi')
  })

  it('sends status and reason', async () => {
    const w = await mountModal()
    await setReason('Pelanggaran')
    await submit()
    expect(changeStatus).toHaveBeenCalledWith('o1', { status: 'suspended', reason: 'Pelanggaran' })
    expect(success).toHaveBeenCalledWith('Status tenant diperbarui')
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('409 stale shows message and refetches detail', async () => {
    changeStatus.mockRejectedValue({
      response: { status: 409, data: { code: 'ORGANIZATION_STATUS_STALE' } },
    })
    await mountModal()
    const spy = vi.spyOn(client, 'invalidateQueries')
    await setReason('x')
    await submit()
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      'Status tenant sudah berubah',
    )
    expect(spy).toHaveBeenCalledWith({
      queryKey: ['platform-console', 'tenant', 'o1', 'detail'],
    })
  })

  it('focuses reason on open', async () => {
    await mountModal()
    await flushPromises()
    expect(document.activeElement).toBe(reason())
  })

  it('Escape closes', async () => {
    const w = await mountModal()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    expect(w.emitted('close')).toBeTruthy()
  })
})
