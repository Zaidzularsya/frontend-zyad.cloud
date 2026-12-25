import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  invalidateQueries: vi.fn(() => Promise.resolve()),
  options: [] as Array<{ onSuccess?: () => unknown }>,
}))

vi.mock('@tanstack/vue-query', () => ({
  useQuery: vi.fn(),
  useQueryClient: () => ({ invalidateQueries: h.invalidateQueries }),
  useMutation: (opts: { onSuccess?: () => unknown }) => {
    h.options.push(opts)
    return opts
  },
}))
vi.mock('./mail.api', () => ({ mailApi: {} }))

import { mailKeys, useMailMutations } from './mail.queries'

describe('useMailMutations invalidasi', () => {
  beforeEach(() => {
    h.invalidateQueries.mockClear()
    h.options.length = 0
  })

  it.each(['createTransport', 'updateTransport', 'testTransport', 'testSender'] as const)(
    '%s menginvalidasi transports dan senders',
    async (name) => {
      const m = useMailMutations()
      await (m[name] as unknown as { onSuccess: () => unknown }).onSuccess()
      const keys = h.invalidateQueries.mock.calls.map((c) => (c as unknown[])[0])
      expect(keys).toContainEqual({ queryKey: mailKeys.transports() })
      expect(keys).toContainEqual({ queryKey: mailKeys.senders() })
    },
  )

  it('saveSender menginvalidasi senders', async () => {
    const m = useMailMutations()
    await (m.saveSender as unknown as { onSuccess: () => unknown }).onSuccess()
    expect(h.invalidateQueries).toHaveBeenCalledWith({ queryKey: mailKeys.senders() })
  })
})
