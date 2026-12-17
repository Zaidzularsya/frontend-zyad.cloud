import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const listAuditLogs = vi.hoisted(() => vi.fn())
vi.mock('@/features/audit/api/audit.api', () => ({ auditApi: { listAuditLogs } }))

import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import TenantActivityTab from './TenantActivityTab.vue'

const tenant = { organization: { id: 'o1', slug: 'acme' } } as PlatformOrganizationDetail

async function mountTab() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const w = mount(TenantActivityTab, {
    props: { tenant },
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return w
}

describe('TenantActivityTab', () => {
  beforeEach(() => listAuditLogs.mockReset())

  it('requests audit logs with organization_id and page', async () => {
    listAuditLogs.mockResolvedValue({
      data: [
        {
          id: 'a1',
          module: 'auth',
          event: 'login',
          actor_user_id: '12345678-aaaa',
          created_at: '2026-12-01T03:00:00Z',
        },
      ],
      meta: { page: 1, per_page: 20, total: 1, total_pages: 1 },
    })
    const w = await mountTab()
    expect(listAuditLogs).toHaveBeenCalledWith({ page: 1, per_page: 20, organization_id: 'o1' })
    expect(w.text()).toContain('auth.login')
    expect(w.text()).toContain('12345678')
    const cards = w.findAll('[data-testid="activity-cards"] li')
    expect(cards).toHaveLength(1)
    expect(cards[0]!.text()).toContain('auth.login')
    expect(cards[0]!.text()).toContain('Aktor: 12345678')
  })

  it('empty state', async () => {
    listAuditLogs.mockResolvedValue({
      data: [],
      meta: { page: 1, per_page: 20, total: 0, total_pages: 1 },
    })
    const w = await mountTab()
    expect(w.text()).toContain('Belum ada aktivitas tercatat untuk tenant ini.')
  })

  it('error retry calls refetch', async () => {
    listAuditLogs.mockRejectedValueOnce({ response: { status: 500 } })
    const w = await mountTab()
    expect(w.text()).toContain('Gagal memuat aktivitas.')
    listAuditLogs.mockReset().mockResolvedValue({
      data: [],
      meta: { page: 1, per_page: 20, total: 0, total_pages: 1 },
    })
    await w.get('button').trigger('click')
    await flushPromises()
    expect(listAuditLogs).toHaveBeenCalledTimes(1)
    expect(w.text()).toContain('Belum ada aktivitas')
  })
})
