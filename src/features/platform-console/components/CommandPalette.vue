<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'

import { platformMenuGroups } from '@/config/menu'
import { filterMenuByPermission } from '@/config/menu-filter'
import CommandPaletteShell, {
  type PaletteGroup,
  type PaletteItem,
} from '@/features/console-shared/components/CommandPaletteShell.vue'
import { platformOrganizationsApi } from '@/features/platform/api/organizations.api'
import { usersApi } from '@/features/users/api/users.api'
import { useAuthStore } from '@/stores/auth.store'
import { useCommandPalette, useCommandPaletteShortcut } from '../composables/useCommandPalette'

const MAX_PER_GROUP = 5
const DEBOUNCE_MS = 250
const MIN_REMOTE_CHARS = 2

const router = useRouter()
const auth = useAuthStore()
const { open, hide } = useCommandPalette()
useCommandPaletteShortcut()

const term = ref('')
const debounced = ref('')

let timer: ReturnType<typeof setTimeout> | undefined
watch(term, (value) => {
  clearTimeout(timer)
  timer = setTimeout(() => (debounced.value = value.trim()), DEBOUNCE_MS)
})

watch(open, (isOpen) => {
  if (!isOpen) return
  term.value = ''
  debounced.value = ''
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
    go: () => router.push({ name: 'platform-tenant-detail', params: { id: org.id } }),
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

const groups = computed<PaletteGroup[]>(() => {
  const list: PaletteGroup[] = []
  if (canTenants.value && debounced.value.length >= MIN_REMOTE_CHARS) {
    list.push({
      id: 'tenant',
      title: 'Tenant',
      items: tenantItems.value,
      loading: tenantsQuery.isFetching.value,
      error: tenantsQuery.isError.value ? 'Gagal memuat tenant' : undefined,
    })
  }
  if (canUsers.value && debounced.value.length >= MIN_REMOTE_CHARS) {
    list.push({
      id: 'user',
      title: 'Pengguna',
      items: userItems.value,
      loading: usersQuery.isFetching.value,
      error: usersQuery.isError.value ? 'Gagal memuat pengguna' : undefined,
    })
  }
  if (menuItems.value.length) list.push({ id: 'menu', title: 'Menu', items: menuItems.value })
  return list
})

function onSelect(item: PaletteItem) {
  hide()
  void item.go()
}
</script>

<template>
  <CommandPaletteShell
    :open="open"
    :term="term"
    placeholder="Cari tenant, pengguna, atau menu"
    empty-hint="Ketik untuk mencari tenant, pengguna, atau menu"
    :groups="groups"
    @update:term="term = $event"
    @close="hide"
    @select="onSelect"
  />
</template>
