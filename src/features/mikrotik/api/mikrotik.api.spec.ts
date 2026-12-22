import { beforeEach, describe, expect, it, vi } from 'vitest'

import { mikrotikApi } from '@/features/mikrotik/api/mikrotik.api'

const mocked = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('@/lib/http', () => ({ http: mocked }))

beforeEach(() => vi.resetAllMocks())

describe('mikrotikApi.control.exportPreview', () => {
  it('meminta blob lewat klien http dengan filter status dan q', async () => {
    const blob = new Blob(['a,b'])
    mocked.get.mockResolvedValue({ data: blob })
    await expect(
      mikrotikApi.control.exportPreview({ status: 'will_isolate', q: 'budi' }),
    ).resolves.toBe(blob)
    expect(mocked.get).toHaveBeenCalledWith('/app/mikrotik/control/preview/export', {
      params: { status: 'will_isolate', q: 'budi' },
      responseType: 'blob',
    })
  })

  it('meneruskan galat agar bisa dipetakan pemanggil', async () => {
    mocked.get.mockRejectedValue(new Error('403'))
    await expect(mikrotikApi.control.exportPreview()).rejects.toThrow('403')
  })
})

describe('mikrotikApi control', () => {
  it('get membuka envelope data', async () => {
    mocked.get.mockResolvedValue({ data: { data: { mode: 'simulation' } } })
    await expect(mikrotikApi.control.get()).resolves.toEqual({ mode: 'simulation' })
    expect(mocked.get).toHaveBeenCalledWith('/app/mikrotik/control')
  })

  it('setMode mengirim mode dan pengecualian', async () => {
    mocked.put.mockResolvedValue({ data: { data: {} } })
    const payload = {
      mode: 'active' as const,
      exemptions: { account_ids: ['a'], reason: 'VIP', until: '2026-12-01' },
    }
    await mikrotikApi.control.setMode(payload)
    expect(mocked.put).toHaveBeenCalledWith('/app/mikrotik/control/mode', payload)
  })

  it('setGraceDays mengirim grace_days', async () => {
    mocked.put.mockResolvedValue({ data: { data: {} } })
    await mikrotikApi.control.setGraceDays(7)
    expect(mocked.put).toHaveBeenCalledWith('/app/mikrotik/control/grace-days', { grace_days: 7 })
  })

  it('preview mengembalikan data dan meta', async () => {
    mocked.get.mockResolvedValue({ data: { data: [{ account_id: 'a' }], meta: { total: 1 } } })
    const r = await mikrotikApi.control.preview({ status: 'exempt', page: 2 })
    expect(r).toEqual({ data: [{ account_id: 'a' }], meta: { total: 1 } })
    expect(mocked.get).toHaveBeenCalledWith('/app/mikrotik/control/preview', {
      params: { status: 'exempt', page: 2 },
    })
  })

  it('pilot: add/remove/test memakai rute dan verb yang benar', async () => {
    mocked.put.mockResolvedValue({})
    mocked.delete.mockResolvedValue({})
    mocked.post.mockResolvedValue({ data: { data: { test_until: 't' } } })
    await mikrotikApi.pilot.add('x')
    await mikrotikApi.pilot.remove('x')
    await expect(mikrotikApi.pilot.startTest('x')).resolves.toEqual({ test_until: 't' })
    await mikrotikApi.pilot.stopTest('x')
    expect(mocked.put).toHaveBeenCalledWith('/app/mikrotik/control/pilot/x')
    expect(mocked.delete).toHaveBeenNthCalledWith(1, '/app/mikrotik/control/pilot/x')
    expect(mocked.post).toHaveBeenCalledWith('/app/mikrotik/control/pilot/x/test')
    expect(mocked.delete).toHaveBeenNthCalledWith(2, '/app/mikrotik/control/pilot/x/test')
  })

  it('restoreAll dan activity', async () => {
    mocked.post.mockResolvedValue({ data: { data: { enqueued: 2 } } })
    await expect(mikrotikApi.control.restoreAll()).resolves.toEqual({ enqueued: 2 })
    mocked.get.mockResolvedValue({ data: { data: [], meta: { limit: 50, offset: 0, total: 0 } } })
    await expect(mikrotikApi.control.activity({ limit: 50 })).resolves.toEqual({
      data: [],
      meta: { limit: 50, offset: 0, total: 0 },
    })
  })
})

describe('mikrotikApi.products.setTrigger', () => {
  it('sends only enabled without a date', async () => {
    mocked.put.mockResolvedValue({ data: { data: {} } })
    await mikrotikApi.products.setTrigger('p1', true)
    expect(mocked.put).toHaveBeenCalledWith('/app/mikrotik/products/p1/trigger', { enabled: true })
  })

  it('adds effective_from when given', async () => {
    mocked.put.mockResolvedValue({ data: { data: {} } })
    await mikrotikApi.products.setTrigger('p1', true, '2026-08-01')
    expect(mocked.put).toHaveBeenCalledWith('/app/mikrotik/products/p1/trigger', {
      enabled: true,
      effective_from: '2026-08-01',
    })
  })
})

describe('mikrotikApi.routers summary/stats', () => {
  it('summary memanggil GET /routers/:id/summary dan membuka envelope', async () => {
    mocked.get.mockResolvedValue({ data: { data: { secrets: { total: 3 }, tasks: {} } } })
    await expect(mikrotikApi.routers.summary('r1')).resolves.toEqual({
      secrets: { total: 3 },
      tasks: {},
    })
    expect(mocked.get).toHaveBeenCalledWith('/app/mikrotik/routers/r1/summary')
  })

  it('stats memanggil GET /routers/:id/stats dan membuka envelope', async () => {
    mocked.get.mockResolvedValue({ data: { data: { identity: 'rb', cpu_load: null } } })
    await expect(mikrotikApi.routers.stats('r1')).resolves.toEqual({
      identity: 'rb',
      cpu_load: null,
    })
    expect(mocked.get).toHaveBeenCalledWith('/app/mikrotik/routers/r1/stats')
  })
})

describe('mikrotikApi.vpn', () => {
  it('config memanggil GET /app/mikrotik/vpn', async () => {
    mocked.get.mockResolvedValue({ data: { data: { enabled: true } } })
    await expect(mikrotikApi.vpn.config()).resolves.toEqual({ enabled: true })
    expect(mocked.get).toHaveBeenCalledWith('/app/mikrotik/vpn')
  })

  it('createRouter memanggil POST /app/mikrotik/routers/vpn', async () => {
    const result = { router: { id: 'r1' }, script: ':put ok' }
    mocked.post.mockResolvedValue({ data: { data: result } })
    await expect(
      mikrotikApi.vpn.createRouter({ name: 'Core-1', version: 'v7', port: 8728 }),
    ).resolves.toEqual(result)
    expect(mocked.post).toHaveBeenCalledWith('/app/mikrotik/routers/vpn', {
      name: 'Core-1',
      version: 'v7',
      port: 8728,
    })
  })

  it('enable memanggil POST /app/mikrotik/routers/:id/vpn', async () => {
    const result = { router: { id: 'r1' }, script: ':put enabled' }
    mocked.post.mockResolvedValue({ data: { data: result } })
    await expect(
      mikrotikApi.vpn.enable('r1', { version: 'v6', protocol: 'openvpn', port: 8728 }),
    ).resolves.toEqual(result)
    expect(mocked.post).toHaveBeenCalledWith('/app/mikrotik/routers/r1/vpn', {
      version: 'v6',
      protocol: 'openvpn',
      port: 8728,
    })
  })

  it('script memanggil POST /app/mikrotik/routers/:id/vpn/script', async () => {
    const result = { router: { id: 'r1' }, script: ':put rotated' }
    mocked.post.mockResolvedValue({ data: { data: result } })
    await expect(
      mikrotikApi.vpn.script('r1', { version: 'v7', protocol: 'openvpn' }),
    ).resolves.toEqual(result)
    expect(mocked.post).toHaveBeenCalledWith('/app/mikrotik/routers/r1/vpn/script', {
      version: 'v7',
      protocol: 'openvpn',
    })
  })

  it('cleanupScript memanggil GET /app/mikrotik/routers/:id/vpn/cleanup-script', async () => {
    mocked.get.mockResolvedValue({ data: { data: { script: ':put clean' } } })
    await expect(mikrotikApi.vpn.cleanupScript('r1')).resolves.toBe(':put clean')
    expect(mocked.get).toHaveBeenCalledWith('/app/mikrotik/routers/r1/vpn/cleanup-script')
  })
})
