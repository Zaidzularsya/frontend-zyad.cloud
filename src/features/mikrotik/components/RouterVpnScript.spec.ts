import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createMemoryHistory, createRouter } from 'vue-router'

import RouterVpnScript from '@/features/mikrotik/components/RouterVpnScript.vue'
import { mikrotikApi } from '@/features/mikrotik/api/mikrotik.api'
import { mikrotikKeys } from '@/features/mikrotik/api/mikrotik.queries'
import { routerFixture } from '@/features/mikrotik/testing/fixtures'
import type { RouterOsVersion, VpnProtocol } from '@/features/mikrotik/types'

vi.mock('@/features/mikrotik/api/mikrotik.api', () => ({
  mikrotikApi: {
    routers: {
      get: vi.fn(),
      check: vi.fn(),
    },
  },
}))

const SECRET_SCRIPT = ':global zyS ""\n:set zyS "rahasia-vpn-001"\n'

describe('RouterVpnScript', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(mikrotikApi.routers.get).mockReset()
    vi.mocked(mikrotikApi.routers.check).mockReset()
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  async function mountScript(
    props: {
      routerId?: string
      script?: string
      version?: RouterOsVersion
      protocol?: VpnProtocol
    } = {},
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  ) {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/mikrotik/routers', name: 'mikrotik-routers', component: { template: '<i/>' } },
        { path: '/mikrotik/accounts', name: 'mikrotik-accounts', component: { template: '<i/>' } },
      ],
    })
    await router.push('/mikrotik/routers')
    const w = mount(RouterVpnScript, {
      props: {
        routerId: props.routerId ?? 'r-vpn',
        script: props.script ?? SECRET_SCRIPT,
        version: props.version ?? 'v7',
        protocol: props.protocol,
      },
      global: { plugins: [router, [VueQueryPlugin, { queryClient }]] },
    })
    await flushPromises()
    return { w, router, queryClient }
  }

  it('copies the exact script to clipboard and falls back to selection + Ctrl+C on failure', async () => {
    vi.mocked(mikrotikApi.routers.get).mockResolvedValue(
      routerFixture({ id: 'r-vpn', vpn: { protocol: 'wireguard', connected: false } }),
    )
    const writeText = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('no'))
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    const { w } = await mountScript()
    const box = w.get<HTMLTextAreaElement>('textarea[aria-label="Script VPN RouterOS"]')
    expect(box.element.value).toBe(SECRET_SCRIPT)

    const copyBtn = w.findAll('button').find((b) => b.text().trim() === 'Salin script')
    await copyBtn?.trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith(SECRET_SCRIPT)
    expect(w.text()).toContain('Script disalin')

    const selectSpy = vi.spyOn(box.element, 'select')
    await copyBtn?.trigger('click')
    await flushPromises()
    expect(selectSpy).toHaveBeenCalled()
    expect(w.text()).toContain('Ctrl+C')
  })

  it('polls every 5s, runs check once upon connection, and shows version + import CTA', async () => {
    vi.mocked(mikrotikApi.routers.get)
      .mockResolvedValueOnce(
        routerFixture({ id: 'r-vpn', vpn: { protocol: 'wireguard', connected: false } }),
      )
      .mockResolvedValue(
        routerFixture({
          id: 'r-vpn',
          vpn: { protocol: 'wireguard', connected: true },
        }),
      )
    vi.mocked(mikrotikApi.routers.check).mockResolvedValue(
      routerFixture({
        id: 'r-vpn',
        routeros_version: '7.8 (stable)',
        last_check_status: 'ok',
        vpn: { protocol: 'wireguard', connected: true },
      }),
    )

    const { w, queryClient } = await mountScript()
    expect(w.text()).toContain('Menunggu router tersambung')
    expect(mikrotikApi.routers.check).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(5_000)
    await flushPromises()

    expect(vi.mocked(mikrotikApi.routers.get).mock.calls.length).toBeGreaterThanOrEqual(2)
    expect(mikrotikApi.routers.check).toHaveBeenCalledTimes(1)
    expect(mikrotikApi.routers.check).toHaveBeenCalledWith('r-vpn')
    expect(w.text()).toContain('Tersambung · RouterOS 7.8 (stable)')
    expect(w.text()).toContain('Lanjut: impor pelanggan')

    // Polling stops once connected
    const callsAfterConnect = vi.mocked(mikrotikApi.routers.get).mock.calls.length
    await vi.advanceTimersByTimeAsync(15_000)
    await flushPromises()
    expect(mikrotikApi.routers.get).toHaveBeenCalledTimes(callsAfterConnect)

    // Script is never stored in query cache or localStorage
    const allCache = JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    )
    expect(allCache).not.toContain('rahasia-vpn-001')
    expect(JSON.stringify(localStorage)).not.toContain('rahasia-vpn-001')
  })

  it('shows API error with Cek lagi instead of VPN error when tunnel connects but check fails', async () => {
    vi.mocked(mikrotikApi.routers.get).mockResolvedValue(
      routerFixture({ id: 'r-vpn', vpn: { protocol: 'wireguard', connected: true } }),
    )
    vi.mocked(mikrotikApi.routers.check).mockRejectedValueOnce({
      response: { data: { code: 'MIKROTIK_AUTH_FAILED', message: 'auth failed' } },
    })

    const { w } = await mountScript()
    expect(mikrotikApi.routers.check).toHaveBeenCalledTimes(1)
    expect(w.text()).toContain('API')
    expect(w.text()).toContain('Router menolak username/password')
    expect(w.text()).not.toContain('Menunggu router tersambung')

    vi.mocked(mikrotikApi.routers.check).mockResolvedValueOnce(
      routerFixture({
        id: 'r-vpn',
        routeros_version: '7.8',
        last_check_status: 'ok',
        vpn: { protocol: 'wireguard', connected: true },
      }),
    )
    const retryBtn = w.findAll('button').find((b) => b.text().trim() === 'Cek lagi')
    expect(retryBtn).toBeDefined()
    await retryBtn?.trigger('click')
    await flushPromises()
    expect(mikrotikApi.routers.check).toHaveBeenCalledTimes(2)
    expect(w.text()).toContain('Tersambung · RouterOS 7.8')
  })

  it('shows common causes after 2 minutes and offers Coba lewat OpenVPN only for v7 wireguard', async () => {
    vi.mocked(mikrotikApi.routers.get).mockResolvedValue(
      routerFixture({ id: 'r-vpn', vpn: { protocol: 'wireguard', connected: false } }),
    )
    const { w } = await mountScript({ version: 'v7', protocol: 'wireguard' })
    expect(w.text()).not.toContain('Coba lewat OpenVPN')

    await vi.advanceTimersByTimeAsync(120_000)
    await flushPromises()

    expect(w.text()).toContain('Jam router')
    const fallbackBtn = w.findAll('button').find((b) => b.text().trim() === 'Coba lewat OpenVPN')
    expect(fallbackBtn).toBeDefined()
    await fallbackBtn?.trigger('click')
    expect(w.emitted('retry-openvpn')).toHaveLength(1)
    w.unmount()

    // For v6: causes appear after 2 min, but NO "Coba lewat OpenVPN" button
    vi.mocked(mikrotikApi.routers.get).mockResolvedValue(
      routerFixture({ id: 'r-v6', vpn: { protocol: 'openvpn', connected: false } }),
    )
    const { w: w6 } = await mountScript({ routerId: 'r-v6', version: 'v6', protocol: 'openvpn' })
    await vi.advanceTimersByTimeAsync(120_000)
    await flushPromises()
    expect(w6.text()).toContain('Jam router')
    expect(
      w6.findAll('button').find((b) => b.text().trim() === 'Coba lewat OpenVPN'),
    ).toBeUndefined()
    w6.unmount()
  })

  it('ignores stale cached connected=true on mount after rotation until fresh poll confirms connected', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    queryClient.setQueryData(
      mikrotikKeys.router('r-vpn'),
      routerFixture({
        id: 'r-vpn',
        routeros_version: '7.8',
        vpn: { protocol: 'wireguard', connected: true },
      }),
    )
    vi.mocked(mikrotikApi.routers.get)
      .mockResolvedValueOnce(
        routerFixture({ id: 'r-vpn', vpn: { protocol: 'wireguard', connected: false } }),
      )
      .mockResolvedValue(
        routerFixture({ id: 'r-vpn', vpn: { protocol: 'wireguard', connected: true } }),
      )
    vi.mocked(mikrotikApi.routers.check).mockResolvedValue(
      routerFixture({
        id: 'r-vpn',
        routeros_version: '7.8',
        last_check_status: 'ok',
        vpn: { protocol: 'wireguard', connected: true },
      }),
    )

    const { w } = await mountScript({ routerId: 'r-vpn' }, queryClient)
    // Stale cache must NOT trigger API check or stop polling before script is pasted.
    expect(mikrotikApi.routers.check).not.toHaveBeenCalled()
    expect(w.text()).toContain('Menunggu router tersambung')

    // Next 5s poll returns fresh connected=true -> now API check runs once.
    await vi.advanceTimersByTimeAsync(5_000)
    await flushPromises()
    expect(mikrotikApi.routers.check).toHaveBeenCalledTimes(1)
    expect(w.text()).toContain('Tersambung · RouterOS 7.8')
    w.unmount()
  })
})
