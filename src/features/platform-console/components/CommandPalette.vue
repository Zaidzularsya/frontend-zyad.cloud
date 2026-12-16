<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'

import BaseModal from '@/components/ui/BaseModal.vue'
import { platformMenuGroups } from '@/config/menu'
import { filterMenuByPermission } from '@/config/menu-filter'
import { platformOrganizationsApi } from '@/features/platform/api/organizations.api'
import { usersApi } from '@/features/users/api/users.api'
import { useAuthStore } from '@/stores/auth.store'
import { useCommandPalette, useCommandPaletteShortcut } from '../composables/useCommandPalette'

const MAX_PER_GROUP = 5
const DEBOUNCE_MS = 250
const MIN_REMOTE_CHARS = 2

interface PaletteItem {
  key: string
  label: string
  hint?: string
  go: () => unknown
}

const router = useRouter()
const auth = useAuthStore()
const { open, hide } = useCommandPalette()
// Komponen ini hanya di-mount di mode platform, jadi Ctrl/Cmd+K tidak diambil alih di /app.
useCommandPaletteShortcut()

const term = ref('')
const debounced = ref('')
const activeIndex = ref(0)
const inputRef = ref<HTMLInputElement | null>(null)

let timer: ReturnType<typeof setTimeout> | undefined
watch(term, (value) => {
  clearTimeout(timer)
  timer = setTimeout(() => (debounced.value = value.trim()), DEBOUNCE_MS)
})

watch(open, async (isOpen) => {
  if (!isOpen) return
  term.value = ''
  debounced.value = ''
  activeIndex.value = 0
  await nextTick()
  inputRef.value?.focus()
})

const permissions = computed(() => auth.user?.permissions ?? [])
const canTenants = computed(() => auth.can('platform.organization.read'))
const canUsers = computed(() => auth.can('user.read'))
const remoteEnabled = (allowed: () => boolean) =>
  computed(() => open.value && allowed() && debounced.value.length >= MIN_REMOTE_CHARS)

const tenantsQuery = useQuery({
  queryKey: computed(() => ['platform-palette', 'tenants', debounced.value]),
  queryFn: () =>
    platformOrganizationsApi.list({ search: debounced.value, per_page: MAX_PER_GROUP }),
  enabled: remoteEnabled(() => canTenants.value),
  staleTime: 30_000,
})

const usersQuery = useQuery({
  queryKey: computed(() => ['platform-palette', 'users', debounced.value]),
  queryFn: () => usersApi.list({ page: 1, search: debounced.value, per_page: MAX_PER_GROUP }),
  enabled: remoteEnabled(() => canUsers.value),
  staleTime: 30_000,
})

const menuItems = computed<PaletteItem[]>(() => {
  const q = term.value.trim().toLowerCase()
  if (!q) return []
  const out: PaletteItem[] = []
  const visit = (nodes: Array<{ label: string; route?: string; children?: unknown[] }>) => {
    for (const node of nodes) {
      if (node.route && node.label.toLowerCase().includes(q)) {
        const name = node.route
        out.push({ key: `menu:${name}`, label: node.label, go: () => router.push({ name }) })
      }
      if (node.children) visit(node.children as typeof nodes)
    }
  }
  for (const group of filterMenuByPermission(platformMenuGroups, permissions.value)) {
    visit(group.items)
  }
  return out.slice(0, MAX_PER_GROUP)
})

const tenantItems = computed<PaletteItem[]>(() =>
  (tenantsQuery.data.value?.data ?? []).slice(0, MAX_PER_GROUP).map((org) => ({
    key: `tenant:${org.id}`,
    label: org.name,
    hint: org.slug,
    // Belum ada halaman detail tenant: arahkan ke daftar dengan filter pencarian.
    go: () => router.push({ name: 'platform-tenants', query: { search: org.name } }),
  })),
)

const userItems = computed<PaletteItem[]>(() =>
  (usersQuery.data.value?.data ?? []).slice(0, MAX_PER_GROUP).map((user) => ({
    key: `user:${user.id}`,
    label: user.name,
    hint: user.email,
    go: () => router.push({ name: 'platform-user-detail', params: { id: user.id } }),
  })),
)

const groups = computed(() => {
  const list: Array<{ id: string; title: string; items: PaletteItem[]; error?: string }> = []
  if (canTenants.value && debounced.value.length >= MIN_REMOTE_CHARS) {
    list.push({
      id: 'tenant',
      title: 'Tenant',
      items: tenantItems.value,
      error: tenantsQuery.isError.value ? 'Gagal memuat tenant' : undefined,
    })
  }
  if (canUsers.value && debounced.value.length >= MIN_REMOTE_CHARS) {
    list.push({
      id: 'user',
      title: 'Pengguna',
      items: userItems.value,
      error: usersQuery.isError.value ? 'Gagal memuat pengguna' : undefined,
    })
  }
  if (menuItems.value.length) list.push({ id: 'menu', title: 'Menu', items: menuItems.value })
  return list
})

const flatItems = computed(() => groups.value.flatMap((g) => g.items))
watch(flatItems, () => {
  if (activeIndex.value >= flatItems.value.length) activeIndex.value = 0
})

const optionId = (key: string) => `palette-opt-${key}`
const activeDescendant = computed(() => {
  const item = flatItems.value[activeIndex.value]
  return item ? optionId(item.key) : undefined
})
const hasTerm = computed(() => term.value.trim().length > 0)

function select(item: PaletteItem) {
  hide()
  void item.go()
}

function onKeydown(event: KeyboardEvent) {
  const count = flatItems.value.length
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (count) activeIndex.value = (activeIndex.value + 1) % count
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    if (count) activeIndex.value = (activeIndex.value - 1 + count) % count
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const item = flatItems.value[activeIndex.value]
    if (item) select(item)
  }
}
</script>

<template>
  <BaseModal :open="open" title="Pencarian cepat" width-class="max-w-xl" @close="hide">
    <input
      ref="inputRef"
      v-model="term"
      type="text"
      role="combobox"
      aria-label="Cari tenant, pengguna, atau menu"
      aria-controls="palette-listbox"
      aria-expanded="true"
      :aria-activedescendant="activeDescendant"
      placeholder="Cari tenant, pengguna, atau menu"
      class="w-full rounded-lg border bg-gray-50 px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-900"
      @keydown="onKeydown"
    />

    <p v-if="!hasTerm" class="mt-4 text-sm text-gray-500">
      Ketik untuk mencari tenant, pengguna, atau menu
    </p>
    <p v-else-if="!groups.length" class="mt-4 text-sm text-gray-500">Tidak ada hasil</p>

    <div id="palette-listbox" role="listbox" aria-label="Hasil pencarian" class="mt-3">
      <section v-for="group in groups" :key="group.id" class="mb-3">
        <h4 class="px-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          {{ group.title }}
        </h4>
        <p v-if="group.error" class="px-2 py-2 text-sm text-red-600">{{ group.error }}</p>
        <div
          v-for="item in group.items"
          :id="optionId(item.key)"
          :key="item.key"
          role="option"
          :aria-selected="flatItems[activeIndex]?.key === item.key"
          class="flex cursor-pointer items-center justify-between rounded-lg px-2 py-2 text-sm"
          :class="
            flatItems[activeIndex]?.key === item.key
              ? 'bg-brand-50 text-brand-700 dark:bg-gray-800'
              : 'hover:bg-gray-50 dark:hover:bg-gray-800'
          "
          @click="select(item)"
          @mousemove="activeIndex = flatItems.findIndex((i) => i.key === item.key)"
        >
          <span class="truncate font-medium">{{ item.label }}</span>
          <span v-if="item.hint" class="ml-3 truncate text-xs text-gray-500">{{ item.hint }}</span>
        </div>
      </section>
    </div>
  </BaseModal>
</template>
