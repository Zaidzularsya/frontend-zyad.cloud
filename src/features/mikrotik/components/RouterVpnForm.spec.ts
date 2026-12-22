import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

import RouterVpnForm from '@/features/mikrotik/components/RouterVpnForm.vue'
import { mikrotikApi } from '@/features/mikrotik/api/mikrotik.api'
import { routerFixture } from '@/features/mikrotik/testing/fixtures'

vi.mock('@/features/mikrotik/api/mikrotik.api', () => ({
  mikrotikApi: {
    vpn: { createRouter: vi.fn() },
  },
}))

const SECRET_SCRIPT = ':global zyS ""\n:set zyS "secret-token-xyz"\n'

describe('RouterVpnForm', () => {
  beforeEach(() => {
    vi.mocked(mikrotikApi.vpn.createRouter).mockReset()
    localStorage.clear()
  })

  function mountForm(queryClient = new QueryClient()) {
    return mount(RouterVpnForm, {
      global: { plugins: [[VueQueryPlugin, { queryClient }]] },
    })
  }

  it('defaults to RouterOS v7 with port 8728 tucked inside Pengaturan lanjutan', () => {
    const w = mountForm()
    const v7 = w.get<HTMLInputElement>('input[type="radio"][value="v7"]')
    const v6 = w.get<HTMLInputElement>('input[type="radio"][value="v6"]')
    expect(v7.element.checked).toBe(true)
    expect(v6.element.checked).toBe(false)

    const details = w.get('details')
    expect(details.attributes('open')).toBeUndefined()
    expect(details.text()).toContain('Pengaturan lanjutan')
    expect(details.get<HTMLInputElement>('input[name="vpn_port"]').element.value).toBe('8728')
  })

  it('creates VPN router, emits created, and keeps script out of cache/localStorage/console', async () => {
    const queryClient = new QueryClient()
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {})
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const result = {
      router: routerFixture({
        id: 'r-vpn',
        name: 'Router Utama',
        host: '198.18.64.10',
        vpn: { protocol: 'wireguard', connected: false },
      }),
      script: SECRET_SCRIPT,
    }
    vi.mocked(mikrotikApi.vpn.createRouter).mockResolvedValueOnce(result)

    const w = mountForm(queryClient)
    await w.get('input[name="vpn_name"]').setValue('Router Utama')
    await w.get('form').trigger('submit')
    await flushPromises()

    expect(mikrotikApi.vpn.createRouter).toHaveBeenCalledWith({
      name: 'Router Utama',
      version: 'v7',
      port: 8728,
    })
    expect(w.emitted('created')?.[0]).toEqual([result, 'v7'])

    const allCache = JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    )
    expect(allCache).not.toContain('secret-token-xyz')
    expect(JSON.stringify(localStorage)).not.toContain('secret-token-xyz')
    for (const spy of [logSpy, infoSpy, warnSpy]) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain('secret-token-xyz')
      spy.mockRestore()
    }
  })

  it('shows Indonesian error message when creation fails', async () => {
    vi.mocked(mikrotikApi.vpn.createRouter).mockRejectedValueOnce({
      response: { data: { code: 'MIKROTIK_ROUTER_NAME_TAKEN', message: 'duplicate' } },
    })
    const w = mountForm()
    await w.get('input[name="vpn_name"]').setValue('Router Utama')
    await w.get('form').trigger('submit')
    await flushPromises()

    expect(w.get('[role="alert"]').text()).toContain('Nama router sudah dipakai')
  })
})
