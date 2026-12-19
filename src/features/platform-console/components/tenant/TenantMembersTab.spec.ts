import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import TenantMembersTab from './TenantMembersTab.vue'

const tenant = { organization: { id: 'o1', slug: 'acme' } } as PlatformOrganizationDetail

describe('TenantMembersTab', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('flag off shows P-07 empty state and no table', () => {
    vi.stubEnv('VITE_CONSOLE_DUMMY_DATA', '')
    const w = mount(TenantMembersTab, { props: { tenant } })
    expect(w.text()).toContain('Daftar anggota tenant belum tersedia.')
    expect(w.text()).toContain('Menunggu API (P-07).')
    expect(w.find('table').exists()).toBe(false)
  })

  it('flag on shows sample rows with DummyDataBadge P-07', () => {
    vi.stubEnv('VITE_CONSOLE_DUMMY_DATA', 'true')
    const w = mount(TenantMembersTab, { props: { tenant } })
    expect(w.find('table').exists()).toBe(true)
    expect(w.text()).toContain('@example.test')
    expect(w.text()).toContain('Data contoh')
    expect(w.find('[title*="P-07"]').exists()).toBe(true)
  })
})
