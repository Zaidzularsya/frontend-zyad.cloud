import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const list = vi.hoisted(() => vi.fn())
const routeQuery = vi.hoisted(() => ({ value: {} as Record<string, unknown> }))
vi.mock('@/features/crm/quotations/api/quotations.api', () => ({
  quotationsApi: { list },
}))
vi.mock('@/features/entitlements/components/QuotaLimitBanner.vue', () => ({
  default: { template: '<div />' },
}))
vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/app/crm/quotations', query: routeQuery.value }),
  RouterLink: { props: ['to'], template: '<a><slot /></a>' },
}))

import QuotationsPage from './QuotationsPage.vue'

async function mountPage() {
  const w = mount(QuotationsPage, {
    global: {
      plugins: [
        [
          VueQueryPlugin,
          { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
        ],
      ],
      stubs: { RouterLink: { template: '<a><slot /></a>' } },
    },
  })
  await flushPromises()
  return w
}

const selectedTab = (w: Awaited<ReturnType<typeof mountPage>>) =>
  w
    .findAll('[role="tab"]')
    .find((t) => t.attributes('aria-selected') === 'true')
    ?.text()

describe('QuotationsPage filter dari URL', () => {
  beforeEach(() => {
    routeQuery.value = {}
    list.mockReset().mockResolvedValue({ data: [], meta: { total: 0 } })
  })

  it('?status=sent mengaktifkan tab Terkirim dan mengirim status ke API', async () => {
    routeQuery.value = { status: 'sent' }
    const w = await mountPage()
    expect(selectedTab(w)).toBe('Terkirim')
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'sent' }))
  })

  it('?status=xyz jatuh ke Semua', async () => {
    routeQuery.value = { status: 'xyz' }
    const w = await mountPage()
    expect(selectedTab(w)).toBe('Semua')
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined }))
  })

  it('tanpa query tetap Semua', async () => {
    const w = await mountPage()
    expect(selectedTab(w)).toBe('Semua')
  })
})
