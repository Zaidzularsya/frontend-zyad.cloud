import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const h = vi.hoisted(() => ({
  invalidate: vi.fn(),
  changeStatus: vi.fn(),
}))

vi.mock('@tanstack/vue-query', async (orig) => {
  const actual = await orig<typeof import('@tanstack/vue-query')>()
  return {
    ...actual,
    useQueryClient: () => ({ invalidateQueries: h.invalidate }),
    useMutation: (opts: {
      mutationFn: (v: unknown) => Promise<unknown>
      onSuccess?: () => unknown
    }) => ({
      mutateAsync: async (v: unknown) => {
        const r = await opts.mutationFn(v)
        await opts.onSuccess?.()
        return r
      },
    }),
  }
})
vi.mock('@/features/platform/api/organizations.api', () => ({
  platformOrganizationsApi: { changeStatus: h.changeStatus },
}))

import { useTenantMutations } from './tenants.queries'

describe('useTenantMutations', () => {
  beforeEach(() => {
    h.invalidate.mockReset()
    h.changeStatus.mockReset().mockResolvedValue({})
  })
  it('changeStatus meng-invalidate detail dan daftar', async () => {
    const m = useTenantMutations(ref('abc'))
    await m.changeStatus.mutateAsync({ status: 'suspended', reason: 'x' })
    expect(h.changeStatus).toHaveBeenCalledWith('abc', { status: 'suspended', reason: 'x' })
    expect(h.invalidate).toHaveBeenCalledWith({ queryKey: ['platform-console', 'tenant', 'abc'] })
    expect(h.invalidate).toHaveBeenCalledWith({ queryKey: ['platform-console', 'tenants'] })
  })
})
