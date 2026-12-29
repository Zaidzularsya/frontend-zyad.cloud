import { describe, expect, it } from 'vitest'

import type { Permission } from '@/types/auth'

import { platformRolePermissions } from './__fixtures__/platform-role-permissions'
import { filterMenuByPermission } from './menu-filter'
import { platformMenuGroups, platformRoutePermissions, type MenuGroup } from './menu'

const titles = (groups: MenuGroup[]) => groups.map((g) => g.label)

type LabelNode = { label: string; children?: readonly LabelNode[] }

function allLabels(groups: readonly MenuGroup[]): string[] {
  const walk = (nodes: readonly LabelNode[]): string[] =>
    nodes.flatMap((n) => [n.label, ...walk(n.children ?? [])])
  return groups.flatMap((g) => walk(g.items))
}

function allPermissions(groups: readonly MenuGroup[]): Permission[] {
  const out = new Set<Permission>()
  const walk = (
    nodes: readonly {
      permission?: Permission | Permission[]
      children?: readonly unknown[]
    }[],
  ) => {
    for (const n of nodes) {
      ;[n.permission ?? []].flat().forEach((p) => out.add(p))
      walk((n.children ?? []) as typeof nodes)
    }
  }
  groups.forEach((g) => walk(g.items))
  return [...out]
}

const withConsole = (role: keyof typeof platformRolePermissions): Permission[] =>
  [...platformRolePermissions[role]] as Permission[]

describe('platformMenuGroups per peran', () => {
  it('Support', () => {
    expect(
      titles(filterMenuByPermission(platformMenuGroups, withConsole('platform_support'))),
    ).toEqual(['', 'Operasional'])
  })

  it('Sales: melihat Produk & Paket (Paket & Harga) dan Penjualan', () => {
    const groups = filterMenuByPermission(platformMenuGroups, withConsole('platform_sales'))
    expect(titles(groups)).toEqual(['', 'Produk & Paket', 'Penjualan'])
    expect(groups[1]?.items.map((i) => i.label)).toEqual(['Paket & Harga'])
  })

  it('Finance: Penjualan hanya berisi Kontrak', () => {
    const groups = filterMenuByPermission(platformMenuGroups, withConsole('platform_finance'))
    expect(titles(groups)).toEqual(['', 'Penjualan', 'Keuangan'])
    expect(groups[1]?.items.map((i) => i.label)).toEqual(['Kontrak'])
  })

  it('Marketing', () => {
    expect(
      titles(filterMenuByPermission(platformMenuGroups, withConsole('platform_marketing'))),
    ).toEqual(['', 'Situs Zyad'])
  })

  it('Super admin melihat kedelapan grup termasuk Talent & Bootcamp', () => {
    const groups = filterMenuByPermission(platformMenuGroups, allPermissions(platformMenuGroups))
    expect(titles(groups)).toEqual([
      '',
      'Operasional',
      'Talent & Bootcamp',
      'Produk & Paket',
      'Penjualan',
      'Keuangan',
      'Situs Zyad',
      'Pengaturan',
    ])
  })
})

describe('platformMenuGroups isi', () => {
  it('tidak memuat item yang dipindah/dihapus dan tanpa em dash', () => {
    const labels = allLabels(platformMenuGroups)
    for (const hidden of ['Credit Notes', 'Refunds', 'Storage Quota', 'Akun Email', 'Integrasi']) {
      expect(labels).not.toContain(hidden)
    }
    for (const label of labels) expect(label).not.toContain('—')
  })

  it('platformRoutePermissions diturunkan dari menu', () => {
    expect(platformRoutePermissions['platform-tenants']).toBe('platform.organization.read')
    expect(platformRoutePermissions['platform-users']).toBe('user.read')
    expect(platformRoutePermissions['platform-crm-products']).toBe('catalog_product.read')
    expect(platformRoutePermissions['platform-talent-applications']).toBe('platform.talent.read')
    expect(platformRoutePermissions['platform-talent-batches']).toBe('platform.talent.read')
  })
})
