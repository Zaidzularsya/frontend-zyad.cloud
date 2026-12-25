import { describe, expect, it } from 'vitest'

import { filterMenuByEntitlement } from '@/features/entitlements/utils/menu-filter'
import { hasPermission } from '@/lib/permission'
import type { Permission } from '@/types/auth'

import {
  customerMenuGroups,
  customerOrganizationMenuItems,
  customerRoutePermissions,
  type MenuGroup,
} from './menu'

function labels(groups: MenuGroup[]): string[] {
  return groups.flatMap((g) =>
    g.items.flatMap((i) => [i.label, ...(i.children?.map((c) => c.label) ?? [])]),
  )
}

function routes(groups: MenuGroup[]): string[] {
  return groups.flatMap((g) =>
    g.items.flatMap((i) => [
      ...(i.route ? [i.route] : []),
      ...(i.children?.flatMap((c) => (c.route ? [c.route] : [])) ?? []),
    ]),
  )
}

// Fitur yang dimiliki workspace; sisanya dianggap tersembunyi (sama seperti useHiddenFeatures).
const visibleMenu = (owned: string[]) =>
  labels(filterMenuByEntitlement(customerMenuGroups, (key) => !owned.includes(key)))

describe('customerMenuGroups', () => {
  it('memuat Beranda di grup pertama tanpa judul dan tanpa menu placeholder buntu', () => {
    expect(customerMenuGroups[0]?.label).toBe('')
    expect(customerMenuGroups[0]?.items.map((i) => [i.label, i.route])).toEqual([
      ['Beranda', 'dashboard'],
    ])
    const allRoutes = routes(customerMenuGroups)
    expect(allRoutes).not.toContain('billing-credit-notes')
    expect(allRoutes).not.toContain('billing-refunds')
    expect(allRoutes).not.toContain('crm-integrations')
  })

  it('urutan grup mengikuti Spec C (Beranda, Penjualan, Penagihan, Jaringan, Situs & File, Pengaturan)', () => {
    expect(customerMenuGroups.map((g) => g.label)).toEqual([
      '',
      'Penjualan',
      'Penagihan',
      'Jaringan',
      'Situs & File',
      'Pengaturan',
    ])
  })

  it('workspace reseller (landing saja): tanpa menu yang ditolak backend, dengan File & Media', () => {
    const menu = visibleMenu(['landing.enabled', 'landing.page_activation'])
    expect(menu).toContain('Beranda')
    expect(menu).toContain('Halaman')
    expect(menu).toContain('File & Media')
    expect(menu).toContain('Invoice Halaman')
    // /app/catalog dan /app/mailboxes butuh crm.enabled atau receivable.enabled.
    expect(menu).not.toContain('Produk & Paket')
    expect(menu).not.toContain('Akun Email')
    expect(menu).not.toContain('Leads')
    expect(menu).not.toContain('Invoice')
  })

  it('Produk & Paket dan Akun Email tampil bila salah satu dari crm.enabled / receivable.enabled ada', () => {
    for (const feature of ['crm.enabled', 'receivable.enabled']) {
      const menu = visibleMenu([feature])
      expect(menu, feature).toContain('Produk & Paket')
      expect(menu, feature).toContain('Akun Email')
    }
  })

  it('menu organisasi: Langganan, Tagihan, Saldo dengan izin yang tepat', () => {
    expect(
      customerOrganizationMenuItems.map((i) => [i.label, i.route, i.permission ?? null]),
    ).toEqual([
      ['Langganan & pemakaian', 'billing', null],
      ['Tagihan', 'billing-bills', 'organization.billing.read'],
      ['Saldo & rekening', 'org-balance', 'settlement.read'],
    ])
    const menu = visibleMenu([])
    expect(menu).not.toContain('Tagihan')
    expect(menu).not.toContain('Pemakaian Paket')
    expect(menu).not.toContain('Saldo Pembayaran')
  })

  it('Pengaturan Penagihan dan Pengaturan CRM berada di grup Pengaturan', () => {
    const settings = customerMenuGroups.find((g) => g.label === 'Pengaturan')!
    const settingRoutes = routes([settings])
    expect(settingRoutes).toContain('users')
    expect(settingRoutes).toContain('service-areas')
    expect(settingRoutes).toContain('whatsapp')
    expect(settingRoutes).toContain('email-accounts')
    expect(settingRoutes).toContain('crm-pipelines')
    expect(settingRoutes).toContain('crm-settings')
    expect(settingRoutes).toContain('billing-receivable-settings')
    expect(settingRoutes).not.toContain('crm-integrations')
  })

  it('Invoice Halaman hanya untuk workspace yang boleh menjual halaman (landing.page_activation)', () => {
    expect(visibleMenu(['landing.enabled', 'landing.page_activation'])).toContain('Invoice Halaman')
    expect(visibleMenu(['landing.enabled'])).not.toContain('Invoice Halaman')
    expect(visibleMenu([])).not.toContain('Invoice Halaman')
  })

  it('menu Situs & File mengikuti landing.enabled dan domain.enabled secara terpisah', () => {
    const landingOnly = visibleMenu(['landing.enabled'])
    expect(landingOnly).toContain('Halaman')
    expect(landingOnly).toContain('Konten')
    expect(landingOnly).not.toContain('Domain')
    expect(landingOnly).not.toContain('Invoice Halaman')

    const domainOnly = visibleMenu(['domain.enabled'])
    expect(domainOnly).toContain('Domain')
    expect(domainOnly).not.toContain('Halaman')
  })

  it('customerRoutePermissions mengumpulkan permission dari setiap route berizin termasuk submenu', () => {
    expect(customerRoutePermissions['billing-invoices']).toBe('invoice.read')
    expect(customerRoutePermissions['crm-pipelines']).toBe('pipeline.read')
    expect(customerRoutePermissions['whatsapp']).toBe('whatsapp.session.read')
    expect(customerRoutePermissions['mikrotik-isolation']).toBe('mikrotik_task.read')
  })
})

const ALL_MIKROTIK: Permission[] = [
  'mikrotik_router.read',
  'mikrotik_secret.read',
  'mikrotik_task.read',
  'mikrotik_control.read',
]

// Meniru urutan di AppSidebar: filter entitlement dulu, lalu permission per item.
function jaringanLabels(permissions: Permission[], hiddenFeatures: string[]) {
  const groups = filterMenuByEntitlement(customerMenuGroups, (key) => hiddenFeatures.includes(key))
  const group = groups.find((g) => g.label === 'Jaringan')
  const items = group?.items
    .filter((i) => !i.permission || hasPermission(permissions, i.permission))
    .map((i) => i.label)
  return items?.length ? items : undefined
}

describe('grup menu Jaringan', () => {
  it('ada di menu tenant dan tiap item memakai feature mikrotik.enabled', () => {
    const group = customerMenuGroups.find((g) => g.label === 'Jaringan')
    expect(group?.items.map((i) => i.label)).toEqual([
      'Ringkasan',
      'Router',
      'Akun PPPoE',
      'Isolir',
    ])
    for (const item of group?.items ?? []) expect(item.feature).toBe('mikrotik.enabled')
  })

  it('tampil penuh bila fitur tidak disembunyikan dan permission lengkap', () => {
    expect(jaringanLabels(ALL_MIKROTIK, [])).toEqual([
      'Ringkasan',
      'Router',
      'Akun PPPoE',
      'Isolir',
    ])
  })

  it('tersembunyi bila mikrotik.enabled hidden', () => {
    expect(jaringanLabels(ALL_MIKROTIK, ['mikrotik.enabled'])).toBeUndefined()
  })

  it('tersembunyi bila tidak ada permission', () => {
    expect(jaringanLabels([], [])).toBeUndefined()
  })

  it('hanya item yang permission-nya terpenuhi', () => {
    expect(jaringanLabels(['mikrotik_task.read'], [])).toEqual(['Isolir'])
  })

  it('Isolir butuh mikrotik_task.read; mikrotik_control.read saja tidak cukup', () => {
    expect(jaringanLabels(['mikrotik_control.read'], [])).toBeUndefined()
  })
})
