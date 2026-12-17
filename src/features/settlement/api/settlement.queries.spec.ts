import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'

const h = vi.hoisted(() => ({ verify: vi.fn(), reject: vi.fn() }))
vi.mock('@/features/settlement/api/settlement.api', () => ({
  settlementApi: { verifyPayoutAccount: h.verify, rejectPayoutAccount: h.reject },
}))

import { pendingPayoutCountKey } from '@/features/platform-console/api/dashboard.queries'
import {
  useRejectPayoutAccountMutation,
  useVerifyPayoutAccountMutation,
} from './settlement.queries'

function run<T>(hook: () => T, client: QueryClient): T {
  let result!: T
  mount(
    defineComponent({
      setup() {
        result = hook()
        return () => null
      },
    }),
    { global: { plugins: [[VueQueryPlugin, { queryClient: client }]] } },
  )
  return result
}

async function expectInvalidatesBadge(fire: (client: QueryClient) => void) {
  const client = new QueryClient()
  const spy = vi.spyOn(client, 'invalidateQueries')
  fire(client)
  await flushPromises()
  expect(spy).toHaveBeenCalledWith({ queryKey: pendingPayoutCountKey })
}

describe('mutation rekening payout', () => {
  it('verify meng-invalidate badge payout Beranda', async () => {
    h.verify.mockResolvedValue({})
    await expectInvalidatesBadge((c) =>
      run(() => useVerifyPayoutAccountMutation(), c).mutate({ id: 'a1' }),
    )
  })

  it('reject meng-invalidate badge payout Beranda', async () => {
    h.reject.mockResolvedValue({})
    await expectInvalidatesBadge((c) =>
      run(() => useRejectPayoutAccountMutation(), c).mutate({ id: 'a1', note: 'x' }),
    )
  })
})
