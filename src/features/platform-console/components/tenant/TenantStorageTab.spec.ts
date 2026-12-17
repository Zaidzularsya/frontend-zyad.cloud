import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const getUsage = vi.hoisted(() => vi.fn())
const setQuota = vi.hoisted(() => vi.fn())
vi.mock('@/features/platform/api/storageQuota.api', () => ({
  storageQuotaApi: { getUsage, setQuota },
}))
const success = vi.hoisted(() => vi.fn())
vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ success, error: vi.fn() }),
}))

import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import { useAuthStore } from '@/stores/auth.store'
import TenantStorageTab from './TenantStorageTab.vue'

const tenant = { organization: { id: 'o1', slug: 'acme' } } as PlatformOrganizationDetail
const GB = 1024 ** 3
const until = new Date(Date.now() + 86_400_000 * 5)
const localInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

async function mountTab() {
  setActivePinia(createPinia())
  useAuthStore().user = { permissions: ['platform.organization.manage'] } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const w = mount(TenantStorageTab, {
    props: { tenant },
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return w
}

describe('TenantStorageTab', () => {
  beforeEach(() => {
    getUsage.mockReset().mockResolvedValue({ used_bytes: 1 * GB, limit_bytes: 4 * GB })
    setQuota.mockReset().mockResolvedValue({})
    success.mockReset()
  })

  it('shows usage and limit', async () => {
    const w = await mountTab()
    expect(w.text()).toContain('1.0 GB / 4.0 GB')
    expect(w.get('[role="progressbar"]').attributes('aria-valuenow')).toBe('25')
  })

  it('null limit shows "Tanpa batas"', async () => {
    getUsage.mockResolvedValue({ used_bytes: GB })
    const w = await mountTab()
    expect(w.text()).toContain('Tanpa batas')
  })

  it('invalid quota shows error and skips API', async () => {
    const w = await mountTab()
    await w.get('form').trigger('submit')
    expect(w.text()).toContain('Isi angka lebih dari 0')
    await w.get('#tenant-storage-quota').setValue('0')
    await w.get('form').trigger('submit')
    expect(w.text()).toContain('Isi angka lebih dari 0')
    expect(setQuota).not.toHaveBeenCalled()
  })

  it('quota below 1 GB shows minimum message and skips API', async () => {
    const w = await mountTab()
    await w.get('#tenant-storage-quota').setValue('0.5')
    await w.get('form').trigger('submit')
    expect(w.text()).toContain('Kuota minimal 1 GB')
    expect(setQuota).not.toHaveBeenCalled()
  })

  it('missing date and reason show errors and skip API', async () => {
    const w = await mountTab()
    await w.get('#tenant-storage-quota').setValue('10')
    await w.get('form').trigger('submit')
    expect(w.text()).toContain('Isi tanggal berakhir')
    expect(w.text()).toContain('Alasan wajib diisi')
    expect(setQuota).not.toHaveBeenCalled()
  })

  it('past date is rejected', async () => {
    const w = await mountTab()
    await w.get('#tenant-storage-quota').setValue('10')
    await w.get('#tenant-storage-until').setValue(localInput(new Date(Date.now() - 86_400_000)))
    await w.get('#tenant-storage-reason').setValue('x')
    await w.get('form').trigger('submit')
    expect(w.text()).toContain('Tanggal berakhir harus di masa depan')
    expect(setQuota).not.toHaveBeenCalled()
  })

  it('progressbar has a single accessible name', async () => {
    const w = await mountTab()
    expect(w.get('[role="progressbar"]').attributes('aria-label')).toBe('Pemakaian Storage')
  })

  it('valid quota calls setQuota with bytes and toasts', async () => {
    const w = await mountTab()
    await w.get('#tenant-storage-quota').setValue('10')
    await w.get('#tenant-storage-until').setValue(localInput(until))
    await w.get('#tenant-storage-reason').setValue('  Kontrak khusus  ')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(setQuota).toHaveBeenCalledWith('o1', 10 * GB, {
      effectiveUntil: new Date(localInput(until)).toISOString(),
      reason: 'Kontrak khusus',
    })
    expect(success).toHaveBeenCalledWith('Kuota storage diperbarui')
    expect(getUsage).toHaveBeenCalledTimes(2)
  })
})
