import type { Permission } from '@/types/auth'

export type TenantTabKey =
  | 'ringkasan'
  | 'langganan'
  | 'pengguna'
  | 'domain'
  | 'storage'
  | 'area'
  | 'aktivitas'

export const TENANT_TABS: { key: TenantTabKey; label: string; permission: Permission | null }[] = [
  { key: 'ringkasan', label: 'Ringkasan', permission: null },
  { key: 'langganan', label: 'Langganan & Fitur', permission: 'platform.organization.manage' },
  { key: 'pengguna', label: 'Pengguna', permission: null },
  { key: 'domain', label: 'Domain', permission: null },
  { key: 'storage', label: 'Storage', permission: 'platform.organization.manage' },
  { key: 'area', label: 'Area Layanan', permission: 'platform.organization.manage' },
  { key: 'aktivitas', label: 'Aktivitas', permission: 'audit.read' },
]

// `dummy` disediakan untuk tab yang kelak bergantung pada data contoh; saat ini belum memengaruhi daftar.
export function visibleTenantTabs(can: (p: Permission) => boolean, dummy: boolean) {
  void dummy
  return TENANT_TABS.filter((t) => t.permission === null || can(t.permission))
}
