import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createMemoryHistory, createRouter, RouterLink } from 'vue-router'

import RoutersPage from '@/features/mikrotik/pages/RoutersPage.vue'
import { mikrotikApi } from '@/features/mikrotik/api/mikrotik.api'
import { planFixture, routerFixture } from '@/features/mikrotik/testing/fixtures'
import { useAuthStore } from '@/stores/auth.store'
import type { Permission } from '@/types/auth'

vi.mock('@/features/mikrotik/api/mikrotik.api', () => ({
  mikrotikApi: {
    routers: {
      list: vi.fn(),
      get: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
      check: vi.fn(),
    },
    setup: { preview: vi.fn(), apply: vi.fn(), cleanup: vi.fn(), allowlistHealth: vi.fn() },
    secrets: { list: vi.fn() },
    vpn: {
      config: vi.fn(),
      createRouter: vi.fn(),
      enable: vi.fn(),
      script: vi.fn(),
      cleanupScript: vi.fn(),
    },
  },
}))

const ALL: Permission[] = [
  'mikrotik_router.read',
  'mikrotik_router.create',
  'mikrotik_router.update',
  'mikrotik_router.delete',
  'mikrotik_router.setup',
] as Permission[]

const R1 = routerFixture({ id: 'r1', name: 'Core-1' })
const R2 = routerFixture({ id: 'r2', name: 'Edge-2' })

async function mountPage(permissions: Permission[], url = '/mikrotik/routers') {
  const pinia = createPinia()
  setActivePinia(pinia)
  useAuthStore().$patch((state) => {
    ;(state as { user: unknown }).user = { id: 'u', name: 'A', email: 'a@x.test', permissions }
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/mikrotik/routers', name: 'mikrotik-routers', component: { template: '<i/>' } },
      { path: '/mikrotik/isolation', name: 'mikrotik-isolation', component: { template: '<i/>' } },
    ],
  })
  await router.push(url)
  const w = mount(RoutersPage, {
    attachTo: document.body,
    global: {
      plugins: [
        pinia,
        router,
        [
          VueQueryPlugin,
          { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
        ],
      ],
    },
  })
  await flushPromises()
  return w
}

const buttons = () => Array.from(document.body.querySelectorAll('button'))
const find = (label: string) => buttons().find((b) => b.textContent?.trim() === label)
// Aksi Ubah/Bersihkan/Hapus ada di menu "⋯"; buka menu baris pertama lalu klik itemnya.
async function menuAction(label: string, routerName = 'Core-1') {
  const trigger = document.body.querySelector<HTMLButtonElement>(
    `button[aria-label="Aksi lain untuk ${routerName}"]`,
  )
  trigger?.click()
  await flushPromises()
  const item = Array.from(document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')).find(
    (e) => e.querySelector('span')?.textContent?.trim() === label,
  )
  item?.click()
  await flushPromises()
  return item
}
const menuLabels = () =>
  Array.from(document.body.querySelectorAll('[role="menuitem"]')).map((e) =>
    e.querySelector('span')?.textContent?.trim(),
  )

describe('RoutersPage', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    vi.mocked(mikrotikApi.routers.list)
      .mockReset()
      .mockResolvedValue({ data: [R1], meta: { total: 1 } } as never)
    vi.mocked(mikrotikApi.secrets.list)
      .mockReset()
      .mockResolvedValue({ data: [], meta: { total: 7 } } as never)
    vi.mocked(mikrotikApi.routers.remove).mockReset().mockResolvedValue(undefined)
    vi.mocked(mikrotikApi.setup.cleanup).mockReset().mockResolvedValue(R1)
    vi.mocked(mikrotikApi.setup.preview).mockReset().mockResolvedValue(planFixture())
    vi.mocked(mikrotikApi.setup.allowlistHealth)
      .mockReset()
      .mockResolvedValue({ total: 4, unresolved: 0 })
    vi.mocked(mikrotikApi.vpn.config).mockReset().mockResolvedValue({ enabled: false })
    vi.mocked(mikrotikApi.vpn.enable)
      .mockReset()
      .mockResolvedValue({
        router: routerFixture({
          id: 'r1',
          host: '198.18.0.10',
          vpn: { protocol: 'openvpn', connected: false },
        }),
        script: ':put migrated-script',
      })
    vi.mocked(mikrotikApi.vpn.script)
      .mockReset()
      .mockResolvedValue({
        router: routerFixture({ id: 'r1', vpn: { protocol: 'wireguard', connected: false } }),
        script: ':put new-script',
      })
  })

  it('shows all actions with every permission and the secret count', async () => {
    await mountPage(ALL)
    for (const l of ['Tambah Router', 'Setup isolir', 'Cek koneksi']) {
      expect(find(l), l).toBeDefined()
    }
    for (const l of ['Ubah', 'Hapus', 'Bersihkan']) expect(find(l), l).toBeUndefined()
    document.body
      .querySelector<HTMLButtonElement>('button[aria-label="Aksi lain untuk Core-1"]')
      ?.click()
    await flushPromises()
    expect(menuLabels()).toEqual(['Ubah', 'Bersihkan', 'Hapus'])
    expect(document.body.textContent).toContain('Ganti nama, host, port, atau kredensial router.')
    expect(document.body.textContent).toContain('7')
  })

  it.each([
    ['mikrotik_router.create', 'Tambah Router'],
    ['mikrotik_router.update', 'Ubah'],
    ['mikrotik_router.delete', 'Hapus'],
    ['mikrotik_router.setup', 'Setup isolir'],
    ['mikrotik_router.setup', 'Bersihkan'],
  ])('hides %s action %s without the permission', async (perm, label) => {
    await mountPage(ALL.filter((p) => p !== perm))
    document.body
      .querySelector<HTMLButtonElement>('button[aria-label="Aksi lain untuk Core-1"]')
      ?.click()
    await flushPromises()
    expect(find(label)).toBeUndefined()
    expect(menuLabels()).not.toContain(label)
  })

  it('renders no row menu when no menu action is permitted', async () => {
    await mountPage(['mikrotik_router.read', 'mikrotik_router.create'] as Permission[])
    expect(document.body.querySelector('button[aria-haspopup="menu"]')).toBeNull()
  })

  it('labels the setup button "Periksa setup" for a ready router', async () => {
    vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
      data: [routerFixture({ id: 'r1', name: 'Core-1', isolir_ready: true })],
      meta: { total: 1 },
    } as never)
    await mountPage(ALL)
    expect(find('Periksa setup')).toBeDefined()
    expect(find('Setup isolir')).toBeUndefined()
  })

  it('paginates: shows DataPagination and requests page 2', async () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      routerFixture({ id: `p${i}`, name: `R-${i}` }),
    )
    vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
      data: many,
      meta: { total: 25 },
    } as never)
    await mountPage(ALL)
    expect(mikrotikApi.routers.list).toHaveBeenLastCalledWith({ page: 1, per_page: 20 })
    expect(document.body.textContent).toContain('router')
    document.body.querySelector<HTMLButtonElement>('button[aria-label*="berikutnya" i]')?.click()
    await flushPromises()
    expect(mikrotikApi.routers.list).toHaveBeenLastCalledWith({ page: 2, per_page: 20 })
  })

  it('fetches a router outside the current page via ?router_id and opens setup', async () => {
    vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
      data: [R1, R2],
      meta: { total: 30 },
    } as never)
    vi.mocked(mikrotikApi.routers.get)
      .mockReset()
      .mockResolvedValue(routerFixture({ id: 'x', name: 'Far-X' }))
    await mountPage(ALL, '/mikrotik/routers?setup=1&router_id=x')
    expect(mikrotikApi.routers.get).toHaveBeenCalledWith('x')
    expect(document.body.textContent).toContain('Setup isolir: Far-X')
  })

  it('requires confirmation before cleanup', async () => {
    await mountPage(ALL)
    await menuAction('Bersihkan')
    expect(mikrotikApi.setup.cleanup).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain('Hanya objek yang dikelola zyad')
    const confirm = buttons().filter((b) => b.textContent?.trim() === 'Bersihkan')
    confirm[confirm.length - 1]?.click()
    await flushPromises()
    expect(mikrotikApi.setup.cleanup).toHaveBeenCalledWith('r1')
  })

  it('explains a 409 delete, links to tasks, and clears the banner on dismiss and retry', async () => {
    vi.mocked(mikrotikApi.routers.remove).mockRejectedValueOnce({
      response: { data: { code: 'MIKROTIK_ROUTER_HAS_ISOLATED_SECRETS', message: 'x' } },
    })
    const w = await mountPage(ALL)
    await menuAction('Hapus')
    const confirmDelete = () =>
      buttons()
        .filter((b) => b.textContent?.trim() === 'Hapus')
        .pop()
    confirmDelete()?.click()
    await flushPromises()
    const alert = w.get('[role="alert"]')
    expect(alert.text()).toContain('masih punya secret terisolir')
    expect(alert.findComponent(RouterLink).props('to')).toEqual({
      name: 'mikrotik-isolation',
      query: { tab: 'tasks' },
    })

    // dismiss
    await alert.get('button').trigger('click')
    expect(w.find('[role="alert"]').exists()).toBe(false)

    // blocked again, then starting another delete clears it, success keeps it cleared
    vi.mocked(mikrotikApi.routers.remove).mockRejectedValueOnce({
      response: { data: { code: 'MIKROTIK_ROUTER_HAS_ISOLATED_SECRETS', message: 'x' } },
    })
    await menuAction('Hapus')
    confirmDelete()?.click()
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    await menuAction('Hapus')
    expect(w.find('[role="alert"]').exists()).toBe(false)
    confirmDelete()?.click()
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(mikrotikApi.routers.remove).toHaveBeenCalledTimes(3)
  })

  it('auto-opens setup for a single router with ?setup=1', async () => {
    await mountPage(ALL, '/mikrotik/routers?setup=1')
    expect(document.body.textContent).toContain('Setup isolir: Core-1')
  })

  it('opens the router matching router_id', async () => {
    vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
      data: [R1, R2],
      meta: { total: 2 },
    } as never)
    await mountPage(ALL, '/mikrotik/routers?setup=1&router_id=r2')
    expect(document.body.textContent).toContain('Setup isolir: Edge-2')
  })

  it('shows a hint instead of opening when several routers and no router_id', async () => {
    vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
      data: [R1, R2],
      meta: { total: 2 },
    } as never)
    await mountPage(ALL, '/mikrotik/routers?setup=1')
    expect(document.body.textContent).not.toContain('Setup isolir: ')
    expect(document.body.textContent).toContain('Pilih router lalu klik Setup isolir')
  })

  it('does not auto-open without the setup permission', async () => {
    await mountPage(
      ALL.filter((p) => p !== 'mikrotik_router.setup'),
      '/mikrotik/routers?setup=1',
    )
    expect(document.body.textContent).not.toContain('Setup isolir: ')
  })

  it('opens late when permissions arrive after routers loaded', async () => {
    const w = await mountPage(
      ALL.filter((p) => p !== 'mikrotik_router.setup'),
      '/mikrotik/routers?setup=1',
    )
    expect(document.body.textContent).not.toContain('Setup isolir: ')
    useAuthStore().$patch((state) => {
      ;(state as { user: { permissions: Permission[] } }).user.permissions = ALL
    })
    await flushPromises()
    expect(document.body.textContent).toContain('Setup isolir: Core-1')
    w.unmount()
  })

  it('M3: shows an error state with retry instead of the empty message when the list fails', async () => {
    vi.mocked(mikrotikApi.routers.list).mockReset().mockRejectedValueOnce(new Error('boom'))
    await mountPage(ALL)
    expect(document.body.textContent).toContain('Gagal memuat router. Coba lagi.')
    expect(document.body.textContent).not.toContain('Belum ada router terdaftar.')
    vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
      data: [R1],
      meta: { total: 1 },
    } as never)
    find('Coba lagi')?.click()
    await flushPromises()
    expect(document.body.textContent).toContain('Core-1')
  })

  it('M2: shows a readable label for a known last_check_status', async () => {
    vi.mocked(mikrotikApi.routers.list)
      .mockReset()
      .mockResolvedValue({
        data: [routerFixture({ id: 'r1', name: 'Core-1', last_check_status: 'auth_failed' })],
        meta: { total: 1 },
      } as never)
    await mountPage(ALL)
    expect(document.body.textContent).toContain('Kredensial ditolak')
  })

  describe('peringatan DNS allowlist', () => {
    const DNS_MSG =
      'DNS router bermasalah: pelanggan terisolir mungkin tidak bisa membuka halaman bayar.'

    it('RoutersPage menampilkan peringatan DNS hanya bila unresolved > 0', async () => {
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [routerFixture({ id: 'r1', isolir_ready: true })],
        meta: { total: 1 },
      } as never)
      vi.mocked(mikrotikApi.setup.allowlistHealth).mockResolvedValue({ total: 4, unresolved: 1 })
      await mountPage(ALL)
      expect(mikrotikApi.setup.allowlistHealth).toHaveBeenCalledWith('r1')
      expect(document.body.textContent).toContain(DNS_MSG)
    })

    it('tidak menampilkan peringatan bila semua ter-resolve', async () => {
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [routerFixture({ id: 'r1', isolir_ready: true })],
        meta: { total: 1 },
      } as never)
      await mountPage(ALL)
      expect(document.body.textContent).not.toContain(DNS_MSG)
    })

    it('tidak memeriksa router yang belum siap isolir', async () => {
      await mountPage(ALL)
      expect(mikrotikApi.setup.allowlistHealth).not.toHaveBeenCalled()
    })

    it('tidak menampilkan nama host', async () => {
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [routerFixture({ id: 'r1', isolir_ready: true })],
        meta: { total: 1 },
      } as never)
      vi.mocked(mikrotikApi.setup.allowlistHealth).mockResolvedValue({ total: 4, unresolved: 4 })
      await mountPage(ALL)
      const text = document.body.textContent ?? ''
      for (const host of ['doku.com', 'zyad.cloud', 'aliyuncs']) expect(text).not.toContain(host)
    })
  })

  describe('router VPN', () => {
    it('shows Terhubung when VPN is connected and API check is ok', async () => {
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [
          routerFixture({
            id: 'r-vpn',
            name: 'VPN-1',
            last_check_status: 'ok',
            vpn: {
              protocol: 'wireguard',
              connected: true,
              last_connected_at: '2026-12-21T10:00:00Z',
            },
          }),
        ],
        meta: { total: 1 },
      } as never)
      await mountPage(ALL)
      expect(document.body.textContent).toContain('Terhubung')
    })

    it('shows Menunggu script when VPN has never connected', async () => {
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [
          routerFixture({
            id: 'r-vpn',
            name: 'VPN-1',
            last_check_status: '',
            vpn: { protocol: 'wireguard', connected: false },
          }),
        ],
        meta: { total: 1 },
      } as never)
      await mountPage(ALL)
      expect(document.body.textContent).toContain('Menunggu script')
    })

    it('shows Terputus sejak <waktu> when VPN connected before and disconnected', async () => {
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [
          routerFixture({
            id: 'r-vpn',
            name: 'VPN-1',
            last_check_status: 'ok',
            vpn: {
              protocol: 'openvpn',
              connected: false,
              last_seen_at: new Date(Date.now() - 5 * 60_000).toISOString(),
              last_connected_at: new Date(Date.now() - 10 * 60_000).toISOString(),
            },
          }),
        ],
        meta: { total: 1 },
      } as never)
      await mountPage(ALL)
      expect(document.body.textContent).toContain('Terputus sejak')
    })

    it('shows API error label instead of Terputus when VPN is connected but API check failed', async () => {
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [
          routerFixture({
            id: 'r-vpn',
            name: 'VPN-1',
            last_check_status: 'auth_failed',
            vpn: {
              protocol: 'wireguard',
              connected: true,
              last_connected_at: '2026-12-21T10:00:00Z',
            },
          }),
        ],
        meta: { total: 1 },
      } as never)
      await mountPage(ALL)
      const rowText = document.body.querySelector('tr[data-router="r-vpn"]')?.textContent ?? ''
      expect(rowText).toContain('Kredensial ditolak')
      expect(rowText).not.toContain('Terputus')
      expect(rowText).not.toContain('Terhubung')
    })

    it('shows Buat script baru only for VPN routers with update permission and warns before rotating', async () => {
      const vpnRouter = routerFixture({
        id: 'r-vpn',
        name: 'VPN-1',
        vpn: { protocol: 'wireguard', connected: true },
      })
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [R1, vpnRouter],
        meta: { total: 2 },
      } as never)
      await mountPage(ALL)

      // Regular router does not have "Buat script baru"
      document.body
        .querySelector<HTMLButtonElement>('button[aria-label="Aksi lain untuk Core-1"]')
        ?.click()
      await flushPromises()
      expect(menuLabels()).not.toContain('Buat script baru')

      // Close and open VPN router menu
      await menuAction('Buat script baru', 'VPN-1')
      expect(document.body.textContent).toContain(
        'Sambungan router ini putus sampai script baru ditempel.',
      )
      expect(mikrotikApi.vpn.script).not.toHaveBeenCalled()
    })

    it('hides Buat script baru without mikrotik_router.update permission', async () => {
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [
          routerFixture({
            id: 'r-vpn',
            name: 'VPN-1',
            vpn: { protocol: 'wireguard', connected: true },
          }),
        ],
        meta: { total: 1 },
      } as never)
      await mountPage(ALL.filter((p) => p !== 'mikrotik_router.update'))
      document.body
        .querySelector<HTMLButtonElement>('button[aria-label="Aksi lain untuk VPN-1"]')
        ?.click()
      await flushPromises()
      expect(menuLabels()).not.toContain('Buat script baru')
    })

    it('migrates a regular v6 router to OpenVPN via Pindah ke VPN and shows the script', async () => {
      vi.mocked(mikrotikApi.vpn.config).mockResolvedValue({ enabled: true })
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [
          routerFixture({
            id: 'r-v6',
            name: 'VoucherMikrotik',
            host: '10.0.9.3',
            port: 8728,
            api_type: 'binary',
            use_tls: false,
            routeros_version: '6.49.10 (long-term)',
            vpn: null,
          }),
        ],
        meta: { total: 1 },
      } as never)
      vi.mocked(mikrotikApi.routers.get).mockResolvedValue(
        routerFixture({
          id: 'r-v6',
          host: '198.18.0.10',
          vpn: { protocol: 'openvpn', connected: false },
        }),
      )
      await mountPage(ALL)

      await menuAction('Pindah ke VPN', 'VoucherMikrotik')
      expect(document.body.textContent).toContain('Pindah router ke VPN')
      expect(document.body.textContent).toContain('secret pelanggan dan setup isolir')
      const v6Radio = document.body.querySelector<HTMLInputElement>(
        'input[name="rotate_version"][value="v6"]',
      )
      expect(v6Radio?.checked).toBe(true)

      find('Buat script VPN')?.click()
      await flushPromises()

      expect(mikrotikApi.vpn.enable).toHaveBeenCalledWith('r-v6', {
        version: 'v6',
        protocol: 'openvpn',
        port: 8728,
      })
      const scriptBox = document.body.querySelector<HTMLTextAreaElement>(
        'textarea[aria-label="Script VPN RouterOS"]',
      )
      expect(scriptBox?.value).toBe(':put migrated-script')
    })

    it('shows cleanup script in delete dialog for VPN router, and not for regular router', async () => {
      const vpnRouter = routerFixture({
        id: 'r-vpn',
        name: 'VPN-1',
        routeros_version: '7.8',
        vpn: { protocol: 'wireguard', connected: true },
      })
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [R1, vpnRouter],
        meta: { total: 2 },
      } as never)
      await mountPage(ALL)

      await menuAction('Hapus', 'Core-1')
      expect(document.body.querySelector('textarea[aria-label="Script pembersih VPN"]')).toBeNull()
      find('Batal')?.click()
      await flushPromises()

      await menuAction('Hapus', 'VPN-1')
      const cleanupBox = document.body.querySelector<HTMLTextAreaElement>(
        'textarea[aria-label="Script pembersih VPN"]',
      )
      expect(cleanupBox).not.toBeNull()
      expect(cleanupBox?.value).toContain('zyad-vpn')
      expect(cleanupBox?.value).toContain('/interface wireguard')
    })

    it('lets user switch delete cleanup script to v7 for an unchecked OpenVPN router (F1)', async () => {
      const uncheckedOvpn = routerFixture({
        id: 'r-ovpn-new',
        name: 'VPN-OVPN',
        routeros_version: '',
        vpn: { protocol: 'openvpn', connected: false },
      })
      vi.mocked(mikrotikApi.routers.list).mockResolvedValue({
        data: [uncheckedOvpn],
        meta: { total: 1 },
      } as never)
      await mountPage(ALL)

      await menuAction('Hapus', 'VPN-OVPN')
      const v7Radio = document.body.querySelector<HTMLInputElement>(
        'input[name="delete_cleanup_version"][value="v7"]',
      )
      expect(v7Radio).not.toBeNull()
      v7Radio!.click()
      await flushPromises()
      const cleanupBox = document.body.querySelector<HTMLTextAreaElement>(
        'textarea[aria-label="Script pembersih VPN"]',
      )
      expect(cleanupBox?.value).toContain('RouterOS v7')
      expect(cleanupBox?.value).toContain('/interface wireguard')
    })
  })
})
