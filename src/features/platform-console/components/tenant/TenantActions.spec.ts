import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const changeStatus = vi.hoisted(() => vi.fn())
const provision = vi.hoisted(() => vi.fn())
const toastSuccess = vi.hoisted(() => vi.fn())
const toastError = vi.hoisted(() => vi.fn())
vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ success: toastSuccess, error: toastError }),
}))
vi.mock('@/features/platform/api/organizations.api', async (orig) => ({
  ...(await orig<typeof import('@/features/platform/api/organizations.api')>()),
  platformOrganizationsApi: { changeStatus, provision },
}))

import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import { useAuthStore } from '@/stores/auth.store'
import TenantActions from './TenantActions.vue'

const ALL = [
  'platform.organization.suspend',
  'platform.organization.provision',
  'platform.organization.impersonate',
]
function mountActions(status: string, perms: string[] = ALL, type = 'customer') {
  setActivePinia(createPinia())
  useAuthStore().user = { permissions: perms } as never
  const tenant = {
    organization: { id: 'o1', name: 'Acme', slug: 'acme', status, type },
  } as PlatformOrganizationDetail
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return mount(TenantActions, {
    props: { tenant },
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
}

describe('TenantActions', () => {
  beforeEach(() => {
    changeStatus.mockReset()
    provision.mockReset()
    toastSuccess.mockReset()
    toastError.mockReset()
  })

  it('active tenant + suspend permission shows Tangguhkan', () => {
    expect(mountActions('active').text()).toContain('Tangguhkan')
  })

  it('platform org never shows Tangguhkan', () => {
    const t = mountActions('active', ALL, 'platform').text()
    expect(t).not.toContain('Tangguhkan')
    expect(t).not.toContain('Aktifkan kembali')
  })

  it('no suspend permission hides status button', () => {
    expect(mountActions('active', []).text()).not.toContain('Tangguhkan')
  })

  it('provision shown only for provisioning_failed with permission', () => {
    expect(mountActions('provisioning_failed').text()).toContain('Provision ulang')
    expect(mountActions('active').text()).not.toContain('Provision ulang')
    expect(mountActions('provisioning_failed', []).text()).not.toContain('Provision ulang')
  })

  it('impersonate button disabled with P-07 note and no API call', async () => {
    const w = mountActions('active')
    const btn = w.findAll('button').find((b) => b.text() === 'Masuk sebagai pengguna')!
    expect(btn.attributes('disabled')).toBeDefined()
    const note = w.get(`#${btn.attributes('aria-describedby')}`)
    expect(note.text()).toBe('Menunggu daftar anggota tenant (P-07).')
    await btn.trigger('click')
    await flushPromises()
    expect(changeStatus).not.toHaveBeenCalled()
    expect(provision).not.toHaveBeenCalled()
  })

  async function confirmProvision() {
    const w = mountActions('provisioning_failed')
    const open = w.findAll('button').find((b) => b.text() === 'Provision ulang')!
    await open.trigger('click')
    await flushPromises()
    const confirm = [...document.querySelectorAll('button')]
      .filter((b) => b.textContent?.trim() === 'Provision ulang')
      .pop()!
    confirm.click()
    await flushPromises()
    return w
  }

  it('provision confirm calls API and toasts success', async () => {
    provision.mockResolvedValue({})
    const w = await confirmProvision()
    expect(provision).toHaveBeenCalledTimes(1)
    expect(toastSuccess).toHaveBeenCalledWith('Penyiapan tenant dijalankan ulang')
    w.unmount()
  })

  it('provision failure toasts the mapped error message', async () => {
    provision.mockRejectedValue({ response: { status: 500, data: { message: 'internal boom' } } })
    const w = await confirmProvision()
    expect(toastError).toHaveBeenCalledWith('Terjadi kesalahan. Coba lagi.')
    w.unmount()
  })

  it('status modal keeps its action after the tenant status changes', async () => {
    const w = mountActions('active')
    await w
      .findAll('button')
      .find((b) => b.text() === 'Tangguhkan')!
      .trigger('click')
    await flushPromises()
    await w.setProps({
      tenant: {
        organization: {
          id: 'o1',
          name: 'Acme',
          slug: 'acme',
          status: 'suspended',
          type: 'customer',
        },
      } as PlatformOrganizationDetail,
    })
    expect(document.body.textContent).toContain('Tangguhkan tenant')
    w.unmount()
  })
})
