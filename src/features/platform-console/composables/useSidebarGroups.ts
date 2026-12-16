import { ref } from 'vue'

function load(storageKey: string): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
  } catch {
    // Storage rusak atau tidak tersedia: semua grup terbuka.
    return []
  }
}

function save(storageKey: string, labels: string[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(labels))
  } catch {
    // Mode privat / kuota penuh: state tetap berlaku selama sesi.
  }
}

// Status lipat grup sidebar, disimpan per browser. Grup berjudul '' tidak bisa dilipat.
// Aturan "grup berisi route aktif selalu terbuka" ditangani pemanggil (butuh konteks route).
export function useSidebarGroups(storageKey = 'platform-sidebar-groups') {
  const collapsed = ref<string[]>(load(storageKey))

  function isCollapsed(label: string): boolean {
    return label !== '' && collapsed.value.includes(label)
  }

  function toggle(label: string) {
    if (label === '') return
    collapsed.value = isCollapsed(label)
      ? collapsed.value.filter((l) => l !== label)
      : [...collapsed.value, label]
    save(storageKey, collapsed.value)
  }

  return { isCollapsed, toggle }
}
