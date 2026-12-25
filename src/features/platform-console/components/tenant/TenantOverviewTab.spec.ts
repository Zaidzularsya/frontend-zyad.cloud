import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import TenantOverviewTab from './TenantOverviewTab.vue'

function detail(over: Partial<PlatformOrganizationDetail> = {}): PlatformOrganizationDetail {
  return {
    organization: {
      id: 'o1',
      type: 'customer',
      slug: 'acme',
      name: 'Acme',
      status: 'active',
      timezone: 'Asia/Jakarta',
      locale: 'id-ID',
      data_placement: 'shared',
      metadata: {},
      created_at: '2026-11-01T00:00:00Z',
      updated_at: '2026-11-02T00:00:00Z',
    },
    placement: { type: 'shared', supported: true, status: 'ok' },
    domains: { total: 3, active: 1, pending: 1, failed: 1, ssl_failed: 0, primary_active: 1 },
    entitlements: { total: 5, active: 4, max_version: 1 },
    health: { status: 'ok', issues: [] },
    ...over,
  }
}

async function mountTab(d: PlatformOrganizationDetail, canSee = true) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/x', component: { template: '<i />' } }],
  })
  await router.push('/x?foo=1')
  await router.isReady()
  return mount(TenantOverviewTab, {
    props: { tenant: d, canSeeEntitlements: canSee },
    global: { plugins: [router], stubs: { RouterLink: false } },
  })
}

describe('TenantOverviewTab', () => {
  it('shows profile values and health issues', async () => {
    const w = await mountTab(
      detail({
        health: {
          status: 'degraded',
          issues: ['one or more domains failed SSL provisioning', 'issue baru dari backend'],
        },
      }),
    )
    expect(w.text()).toContain('Asia/Jakarta')
    expect(w.text()).toContain('id-ID')
    expect(w.text()).toContain('shared (ok)')
    expect(w.text()).toContain('Perlu perhatian')
    expect(w.text()).toContain('Ada domain yang gagal mendapatkan SSL')
    expect(w.text()).toContain('issue baru dari backend')
    expect(w.text()).not.toContain('degraded')
    expect(w.text()).toContain('1 aktif dari 3, 1 menunggu, 1 gagal')
  })

  it('empty issues shows "Tidak ada masalah terdeteksi."', async () => {
    const w = await mountTab(detail())
    expect(w.text()).toContain('Sehat')
    expect(w.text()).toContain('Tidak ada masalah terdeteksi.')
  })

  it('domain summary links to ?tab=domain', async () => {
    const w = await mountTab(detail())
    const hrefs = w.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs.some((h) => h?.includes('tab=domain') && h.includes('foo=1'))).toBe(true)
    expect(hrefs.some((h) => h?.includes('tab=langganan'))).toBe(true)
  })

  it('entitlement is plain text when langganan tab is hidden', async () => {
    const w = await mountTab(detail(), false)
    expect(w.findAll('a').some((a) => a.attributes('href')?.includes('langganan'))).toBe(false)
    expect(w.text()).toContain('4 aktif dari 5')
  })
})
