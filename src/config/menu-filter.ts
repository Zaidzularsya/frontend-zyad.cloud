import type { MenuChildItem, MenuGroup, MenuItem } from '@/config/menu'
import { hasPermission } from '@/lib/permission'
import type { Permission } from '@/types/auth'

type Node = MenuItem | MenuChildItem

function canView(node: Node, permissions: readonly Permission[]): boolean {
  return !node.permission || hasPermission(permissions, node.permission)
}

function filterChildren(
  children: MenuChildItem[],
  permissions: readonly Permission[],
): MenuChildItem[] {
  return children
    .filter((child) => canView(child, permissions))
    .map((child) =>
      child.children ? { ...child, children: filterChildren(child.children, permissions) } : child,
    )
}

// Menyaring menu berdasarkan permission pengguna. Item tanpa `permission` selalu tampil. Child
// difilter; item yang tidak punya route dan kehilangan semua child dibuang (item induk ber-route
// tetap tampil, sama seperti perilaku lama sidebar). Grup tanpa item dibuang. Tidak memutasi input.
export function filterMenuByPermission(
  groups: MenuGroup[],
  permissions: readonly Permission[],
): MenuGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items
        .filter((item) => canView(item, permissions))
        .map((item) =>
          item.children ? { ...item, children: filterChildren(item.children, permissions) } : item,
        )
        .filter((item) => item.route || item.children?.length),
    }))
    .filter((group) => group.items.length > 0)
}
