import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

import RouterFormModal from '@/features/mikrotik/components/RouterFormModal.vue'
import { mikrotikApi } from '@/features/mikrotik/api/mikrotik.api'
import { routerFixture } from '@/features/mikrotik/testing/fixtures'

vi.mock('@/features/mikrotik/api/mikrotik.api', () => ({
  mikrotikApi: {
    routers: { create: vi.fn(), update: vi.fn(), get: vi.fn(), check: vi.fn() },
    vpn: { config: vi.fn(), createRouter: vi.fn(), script: vi.fn() },
  },
}))

describe('RouterFormModal', () => {
  beforeEach(() => {
    vi.mocked(mikrotikApi.routers.update).mockReset().mockResolvedValue(routerFixture())
    vi.mocked(mikrotikApi.routers.create).mockReset().mockResolvedValue(routerFixture())
    vi.mocked(mikrotikApi.routers.get)
      .mockReset()
      .mockResolvedValue(
        routerFixture({ id: 'r-vpn', vpn: { protocol: 'wireguard', connected: false } }),
      )
    vi.mocked(mikrotikApi.routers.check).mockReset().mockResolvedValue(routerFixture())
    vi.mocked(mikrotikApi.vpn.config).mockReset().mockResolvedValue({ enabled: false })
    vi.mocked(mikrotikApi.vpn.createRouter).mockReset()
    vi.mocked(mikrotikApi.vpn.script).mockReset()
    document.body.innerHTML = ''
  })

  function mountForm(router?: ReturnType<typeof routerFixture>) {
    return mount(RouterFormModal, {
      props: { open: true, router },
      global: { plugins: [[VueQueryPlugin, { queryClient: new QueryClient() }]] },
      attachTo: document.body,
    })
  }

  it('omits password from PATCH when left empty', async () => {
    mountForm(routerFixture())
    await flushPromises()
    document.body.querySelector('form')?.dispatchEvent(new Event('submit'))
    await flushPromises()
    const payload = vi.mocked(mikrotikApi.routers.update).mock.calls[0]?.[1]
    expect(payload).toBeDefined()
    expect(payload).not.toHaveProperty('password')
    expect(payload).toMatchObject({ name: 'Core-1', host: '10.0.0.1', port: 8728 })
  })

  it('sends password on PATCH when filled', async () => {
    mountForm(routerFixture())
    await flushPromises()
    const input = document.body.querySelector('input[name="password"]') as HTMLInputElement
    input.value = 'rahasia'
    input.dispatchEvent(new Event('input'))
    document.body.querySelector('form')?.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(vi.mocked(mikrotikApi.routers.update).mock.calls[0]?.[1]).toMatchObject({
      password: 'rahasia',
    })
  })

  it('creates with port as number and password', async () => {
    mountForm()
    await flushPromises()
    const set = (name: string, value: string) => {
      const el = document.body.querySelector(`input[name="${name}"]`) as HTMLInputElement
      el.value = value
      el.dispatchEvent(new Event('input'))
    }
    set('name', 'R2')
    set('host', '10.0.0.2')
    set('port', '8729')
    set('username', 'zyad')
    set('password', 'pw')
    document.body.querySelector('form')?.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(mikrotikApi.routers.create).toHaveBeenCalledWith({
      name: 'R2',
      host: '10.0.0.2',
      port: 8729,
      username: 'zyad',
      password: 'pw',
      use_tls: false,
      tls_fingerprint: '',
    })
  })

  it('clears a stale fingerprint when TLS is off', async () => {
    mountForm(routerFixture({ use_tls: false, tls_fingerprint: 'AA:BB' }))
    await flushPromises()
    document.body.querySelector('form')?.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(vi.mocked(mikrotikApi.routers.update).mock.calls[0]?.[1]).toMatchObject({
      tls_fingerprint: '',
    })
  })

  it('offers to pin the fingerprint from a TLS_UNTRUSTED error', async () => {
    vi.mocked(mikrotikApi.routers.create).mockRejectedValueOnce({
      response: {
        data: {
          code: 'MIKROTIK_TLS_UNTRUSTED',
          message: 'x',
          data: { fingerprint: 'AA:BB:CC', pin_mismatch: false },
        },
      },
    })
    mountForm()
    await flushPromises()
    document.body.querySelector('form')?.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(document.body.textContent).toContain('Sidik jari: AA:BB:CC')
    const btn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Pakai fingerprint ini'),
    )
    btn?.click()
    await flushPromises()
    const fp = document.body.querySelector('input[name="tls_fingerprint"]') as HTMLInputElement
    expect(fp.value).toBe('AA:BB:CC')
  })

  it('pin mismatch shows a distinct warning and needs verification before replacing', async () => {
    vi.mocked(mikrotikApi.routers.update).mockRejectedValueOnce({
      response: {
        data: {
          code: 'MIKROTIK_TLS_UNTRUSTED',
          message: 'x',
          data: { fingerprint: 'NEW:FP', pin_mismatch: true },
        },
      },
    })
    mountForm(routerFixture({ use_tls: true, tls_fingerprint: 'OLD:FP' }))
    await flushPromises()
    document.body.querySelector('form')?.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(document.body.textContent).toContain('Sidik jari sertifikat berbeda dari yang tersimpan')
    expect(document.body.textContent).toContain('/certificate print')
    const findBtn = () =>
      Array.from(document.body.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Ganti fingerprint'),
      )
    expect(findBtn()?.disabled).toBe(true)
    const check = document.body.querySelector(
      'input[name="verified_fingerprint"]',
    ) as HTMLInputElement
    check.click()
    await flushPromises()
    expect(findBtn()?.disabled).toBe(false)
    findBtn()?.click()
    await flushPromises()
    const fp = document.body.querySelector('input[name="tls_fingerprint"]') as HTMLInputElement
    expect(fp.value).toBe('NEW:FP')
  })

  it('first-time pin keeps the simple flow without a verification checkbox', async () => {
    vi.mocked(mikrotikApi.routers.create).mockRejectedValueOnce({
      response: {
        data: {
          code: 'MIKROTIK_TLS_UNTRUSTED',
          message: 'x',
          data: { fingerprint: 'AA:BB', pin_mismatch: false },
        },
      },
    })
    mountForm()
    await flushPromises()
    document.body.querySelector('form')?.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(document.body.querySelector('input[name="verified_fingerprint"]')).toBeNull()
    expect(document.body.textContent).not.toContain('Sidik jari sertifikat berbeda')
    expect(document.body.textContent).toContain('Isi ke kolom Fingerprint')
  })

  it('offers Pindah ke VPN when editing a non-VPN router and VPN is enabled', async () => {
    const legacy = routerFixture({
      id: 'r-legacy',
      name: 'VoucherMikrotik',
      host: '10.0.9.3',
      routeros_version: '6.49.10 (long-term)',
      vpn: null,
    })
    mountForm(legacy)
    await flushPromises()
    expect(
      Array.from(document.body.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Pindah ke VPN',
      ),
    ).toBeUndefined()

    document.body.innerHTML = ''
    vi.mocked(mikrotikApi.vpn.config).mockResolvedValue({ enabled: true })
    const w = mountForm(legacy)
    await flushPromises()
    const migrateBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Pindah ke VPN',
    )
    expect(migrateBtn).toBeDefined()
    migrateBtn?.click()
    await flushPromises()
    expect(w.emitted('migrate-vpn')).toEqual([[legacy]])
  })

  it('hides host, port, and TLS fields and omits them from PATCH when editing a VPN router', async () => {
    mountForm(
      routerFixture({
        id: 'r-vpn',
        name: 'Router Cabang',
        host: '198.18.64.10',
        port: 8728,
        use_tls: false,
        vpn: { protocol: 'wireguard', connected: true },
      }),
    )
    await flushPromises()
    expect(document.body.querySelector('input[name="host"]')).toBeNull()
    expect(document.body.querySelector('input[name="port"]')).toBeNull()
    expect(document.body.querySelector('input[type="checkbox"]')).toBeNull()
    expect(document.body.querySelector('input[name="tls_fingerprint"]')).toBeNull()

    const nameInput = document.body.querySelector('input[name="name"]') as HTMLInputElement
    nameInput.value = 'Router Cabang Baru'
    nameInput.dispatchEvent(new Event('input'))
    document.body.querySelector('form')?.dispatchEvent(new Event('submit'))
    await flushPromises()

    const payload = vi.mocked(mikrotikApi.routers.update).mock.calls[0]?.[1]
    expect(payload).toEqual({ name: 'Router Cabang Baru', username: 'zyad' })
    expect(payload).not.toHaveProperty('host')
    expect(payload).not.toHaveProperty('port')
    expect(payload).not.toHaveProperty('use_tls')
    expect(payload).not.toHaveProperty('tls_fingerprint')
  })

  it('shows public IP question only when VPN config is enabled, otherwise shows regular form', async () => {
    mountForm()
    await flushPromises()
    expect(document.body.textContent).not.toContain('Apakah router punya IP publik?')
    expect(document.body.querySelector('input[name="host"]')).not.toBeNull()

    document.body.innerHTML = ''
    vi.mocked(mikrotikApi.vpn.config).mockResolvedValue({ enabled: true })
    mountForm()
    await flushPromises()
    expect(document.body.textContent).toContain('Apakah router punya IP publik?')
    expect(document.body.textContent).toContain('Tidak / tidak tahu')
    expect(document.body.textContent).toContain('Ya, punya IP publik')
    expect(document.body.querySelector('input[name="vpn_name"]')).not.toBeNull()
  })

  it('warns before closing an unconnected VPN script dialog and clears script on confirm', async () => {
    vi.mocked(mikrotikApi.vpn.config).mockResolvedValue({ enabled: true })
    vi.mocked(mikrotikApi.vpn.createRouter).mockResolvedValue({
      router: routerFixture({
        id: 'r-vpn',
        name: 'Router Cabang',
        host: '198.18.64.10',
        vpn: { protocol: 'wireguard', connected: false },
      }),
      script: ':global zyS "secret-one-time"',
    })

    const w = mountForm()
    await flushPromises()

    const nameInput = document.body.querySelector('input[name="vpn_name"]') as HTMLInputElement
    nameInput.value = 'Router Cabang'
    nameInput.dispatchEvent(new Event('input'))
    document.body.querySelector('form')?.dispatchEvent(new Event('submit'))
    await flushPromises()

    const box = document.body.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label="Script VPN RouterOS"]',
    )
    expect(box?.value).toContain('secret-one-time')

    // Attempt to close before connected -> confirmation warning appears, modal stays open
    const closeBtn = document.body.querySelector<HTMLButtonElement>('button[aria-label="Tutup"]')
    closeBtn?.click()
    await flushPromises()
    expect(w.emitted('close')).toBeUndefined()
    expect(document.body.textContent).toContain('tidak bisa dilihat lagi')

    // Confirm close -> script cleared and close emitted
    const confirmClose = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tutup dan hapus script'),
    )
    confirmClose?.click()
    await flushPromises()
    expect(w.emitted('close')).toHaveLength(1)
    expect(document.body.querySelector('textarea[aria-label="Script VPN RouterOS"]')).toBeNull()
  })

  it('rotates to OpenVPN when Coba lewat OpenVPN is clicked after timeout', async () => {
    vi.useFakeTimers()
    try {
      vi.mocked(mikrotikApi.vpn.config).mockResolvedValue({ enabled: true })
      vi.mocked(mikrotikApi.vpn.createRouter).mockResolvedValue({
        router: routerFixture({
          id: 'r-vpn',
          name: 'Router Cabang',
          port: 8730,
          vpn: { protocol: 'wireguard', connected: false },
        }),
        script: ':global zyS "wg-script"',
      })
      vi.mocked(mikrotikApi.vpn.script).mockResolvedValue({
        router: routerFixture({
          id: 'r-vpn',
          name: 'Router Cabang',
          port: 8730,
          vpn: { protocol: 'openvpn', connected: false },
        }),
        script: ':global zyS "ovpn-script"',
      })

      mountForm()
      await flushPromises()

      const nameInput = document.body.querySelector('input[name="vpn_name"]') as HTMLInputElement
      nameInput.value = 'Router Cabang'
      nameInput.dispatchEvent(new Event('input'))
      document.body.querySelector('form')?.dispatchEvent(new Event('submit'))
      await flushPromises()

      await vi.advanceTimersByTimeAsync(120_000)
      await flushPromises()

      const fallbackBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Coba lewat OpenVPN'),
      )
      expect(fallbackBtn).toBeDefined()
      fallbackBtn?.click()
      await flushPromises()

      expect(mikrotikApi.vpn.script).toHaveBeenCalledWith('r-vpn', {
        version: 'v7',
        protocol: 'openvpn',
        port: 8730,
      })
      const box = document.body.querySelector<HTMLTextAreaElement>(
        'textarea[aria-label="Script VPN RouterOS"]',
      )
      expect(box?.value).toBe(':global zyS "ovpn-script"')
      // F1 regression: v7 router falling back to OpenVPN before first check must keep label v7.
      expect(document.body.textContent).toContain('Script RouterOS v7')
      expect(document.body.textContent).not.toContain('Script RouterOS v6')
    } finally {
      vi.useRealTimers()
    }
  })
})
