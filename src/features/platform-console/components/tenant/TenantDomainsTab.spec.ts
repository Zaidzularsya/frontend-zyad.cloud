import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'

import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import TenantDomainsTab from './TenantDomainsTab.vue'

const tenant = {
  organization: { id: 'o1', slug: 'acme' },
  domains: { total: 4, active: 2, pending: 1, failed: 0, ssl_failed: 0, primary_active: 1 },
} as PlatformOrganizationDetail

function mountTab() {
  const router = createRouter({ history: createMemoryHistory(), routes: [] })
  return mount(TenantDomainsTab, { props: { tenant }, global: { plugins: [router] } })
}

describe('TenantDomainsTab', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('shows real counts', () => {
    vi.stubEnv('VITE_CONSOLE_DUMMY_DATA', '')
    expect(mountTab().text()).toContain('2 aktif dari 4, 1 menunggu')
  })

  it('flag off shows P-08 message', () => {
    vi.stubEnv('VITE_CONSOLE_DUMMY_DATA', '')
    const w = mountTab()
    expect(w.text()).toContain('Daftar domain belum tersedia.')
    expect(w.text()).toContain('Menunggu API (P-08).')
  })

  it('flag on shows sample hosts with badge', () => {
    vi.stubEnv('VITE_CONSOLE_DUMMY_DATA', 'true')
    const w = mountTab()
    expect(w.text()).toContain('acme.zyad.cloud')
    expect(w.text()).toContain('contoh-acme.example.test')
    expect(w.find('[title*="P-08"]').exists()).toBe(true)
  })
})
