import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }))
vi.mock('@/lib/http', () => ({ http: h }))

import { platformOrganizationsApi } from './organizations.api'

const ok = (data: unknown) => ({ data: { success: true, message: 'ok', data } })

describe('platformOrganizationsApi detail', () => {
  beforeEach(() => {
    h.get.mockReset()
    h.post.mockReset()
    h.patch.mockReset()
  })

  it('get', async () => {
    h.get.mockResolvedValue(ok({ a: 1 }))
    await expect(platformOrganizationsApi.get('abc')).resolves.toEqual({ a: 1 })
    expect(h.get).toHaveBeenCalledWith('/platform/organizations/abc')
  })
  it('changeStatus', async () => {
    h.patch.mockResolvedValue(ok({ id: 'abc' }))
    await platformOrganizationsApi.changeStatus('abc', { status: 'suspended', reason: 'x' })
    expect(h.patch).toHaveBeenCalledWith('/platform/organizations/abc/status', {
      status: 'suspended',
      reason: 'x',
    })
  })
  it('provision', async () => {
    h.post.mockResolvedValue(ok({}))
    await platformOrganizationsApi.provision('abc')
    expect(h.post).toHaveBeenCalledWith('/platform/organizations/abc/provision')
  })
  it('upsertEntitlement menambah source platform_override', async () => {
    h.patch.mockResolvedValue(ok({}))
    await platformOrganizationsApi.upsertEntitlement('abc', {
      feature_key: 'k',
      status: 'active',
      limits: {},
      effective_until: '2030-01-01T00:00:00.000Z',
      reason: 'r',
    })
    expect(h.patch).toHaveBeenCalledWith(
      '/platform/organizations/abc/entitlements',
      expect.objectContaining({ source: 'platform_override', feature_key: 'k' }),
    )
  })
  it('serviceAreas', async () => {
    h.get.mockResolvedValue(ok({ items: [] }))
    await platformOrganizationsApi.serviceAreas('abc')
    expect(h.get).toHaveBeenCalledWith('/platform/organizations/abc/service-areas')
  })
})
