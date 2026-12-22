<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'

import { customerMenuGroups, customerOrganizationMenuItems } from '@/config/menu'
import { filterMenuByPermission } from '@/config/menu-filter'
import CommandPaletteShell, {
  type PaletteGroup,
  type PaletteItem,
} from '@/features/console-shared/components/CommandPaletteShell.vue'
import { contactsApi } from '@/features/crm/contacts/api/contacts.api'
import { dealsApi } from '@/features/crm/deals/api/deals.api'
import { useEntitlementSummaryQuery } from '@/features/entitlements/api/entitlements.queries'
import { useHiddenFeatures } from '@/features/entitlements/composables/useHiddenFeatures'
import { filterMenuByEntitlement } from '@/features/entitlements/utils/menu-filter'
import { mikrotikApi } from '@/features/mikrotik/api/mikrotik.api'
import {
  useCommandPalette,
  useCommandPaletteShortcut,
} from '@/features/platform-console/composables/useCommandPalette'
import { receivableApi } from '@/features/receivable/api/receivable.api'
import { hasPermission } from '@/lib/permission'
import { formatCurrency } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'
import type { Permission } from '@/types/auth'

const MAX_PER_GROUP = 5
const DEBOUNCE_MS = 250
const MIN_REMOTE_CHARS = 2

const router = useRouter()
const auth = useAuthStore()
const entitlementSummary = useEntitlementSummaryQuery()
const isFeatureHidden = useHiddenFeatures()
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
const entitlementReady = computed(
  () => !entitlementSummary.isPending.value || entitlementSummary.isError.value,
)

function canAccess(feature: string, permission: Permission): boolean {
  return (
    entitlementReady.value &&
    !isFeatureHidden(feature) &&
    hasPermission(permissions.value, permission)
  )
}

const canContacts = computed(() => canAccess('crm.enabled', 'contact.read'))
const canDeals = computed(() => canAccess('crm.enabled', 'deal.read'))
const canInvoices = computed(() => canAccess('receivable.enabled', 'invoice.read'))
const canSecrets = computed(() => canAccess('mikrotik.enabled', 'mikrotik_secret.read'))

const remoteEnabled = (allowed: () => boolean) =>
  computed(() => open.value && allowed() && debounced.value.length >= MIN_REMOTE_CHARS)

const contactsQuery = useQuery({
  queryKey: computed(() => ['tenant-palette', 'contacts', debounced.value]),
  queryFn: () => contactsApi.list({ page: 1, search: debounced.value, per_page: MAX_PER_GROUP }),
  enabled: remoteEnabled(() => canContacts.value),
  staleTime: 30_000,
})

const dealsQuery = useQuery({
  queryKey: computed(() => ['tenant-palette', 'deals', debounced.value]),
  queryFn: () => dealsApi.list({ page: 1, search: debounced.value, per_page: MAX_PER_GROUP }),
  enabled: remoteEnabled(() => canDeals.value),
  staleTime: 30_000,
})

const invoicesQuery = useQuery({
  queryKey: computed(() => ['tenant-palette', 'invoices', debounced.value]),
  queryFn: () =>
    receivableApi.invoices.list({ page: 1, search: debounced.value, per_page: MAX_PER_GROUP }),
  enabled: remoteEnabled(() => canInvoices.value),
  staleTime: 30_000,
})

const secretsQuery = useQuery({
  queryKey: computed(() => ['tenant-palette', 'secrets', debounced.value]),
  queryFn: () => mikrotikApi.secrets.list({ page: 1, q: debounced.value, per_page: MAX_PER_GROUP }),
  enabled: remoteEnabled(() => canSecrets.value),
  staleTime: 30_000,
})

const menuItems = computed<PaletteItem[]>(() => {
  const q = term.value.trim().toLowerCase()
  if (!q) return []
  const out: PaletteItem[] = []
  const seen = new Set<string>()

  const pushRoute = (label: string, routeName: string, hint?: string) => {
    if (seen.has(routeName)) return
    seen.add(routeName)
    out.push({
      key: `menu:${routeName}`,
      label,
      hint,
      go: () => router.push({ name: routeName }),
    })
  }

  const visit = (
    nodes: Array<{ label: string; route?: string; children?: unknown[] }>,
    groupLabel: string,
  ) => {
    for (const node of nodes) {
      if (node.route && node.label.toLowerCase().includes(q)) {
        pushRoute(node.label, node.route, groupLabel || undefined)
      }
      if (node.children) visit(node.children as typeof nodes, groupLabel)
    }
  }

  const groups = filterMenuByPermission(
    filterMenuByEntitlement(customerMenuGroups, isFeatureHidden),
    permissions.value,
  )
  for (const group of groups) {
    visit(group.items, group.label)
  }

  if (hasPermission(permissions.value, 'organization.billing.read')) {
    for (const item of customerOrganizationMenuItems) {
      if (
        item.route &&
        (!item.permission || hasPermission(permissions.value, item.permission)) &&
        item.label.toLowerCase().includes(q)
      ) {
        pushRoute(item.label, item.route, 'Organisasi')
      }
    }
  }

  return out.slice(0, MAX_PER_GROUP)
})

const contactItems = computed<PaletteItem[]>(() =>
  (contactsQuery.data.value?.data ?? []).slice(0, MAX_PER_GROUP).map((contact) => {
    const fullName = [contact.first_name, contact.last_name].filter(Boolean).join(' ')
    return {
      key: `contact:${contact.id}`,
      label: fullName || contact.email || 'Kontak',
      hint: contact.email || contact.phone || undefined,
      go: () => router.push({ name: 'crm-contact-detail', params: { id: contact.id } }),
    }
  }),
)

const dealItems = computed<PaletteItem[]>(() =>
  (dealsQuery.data.value?.data ?? []).slice(0, MAX_PER_GROUP).map((deal) => ({
    key: `deal:${deal.id}`,
    label: deal.title,
    hint: deal.value ? formatCurrency(Number(deal.value)) : undefined,
    go: () => router.push({ name: 'crm-deal-detail', params: { id: deal.id } }),
  })),
)

const invoiceItems = computed<PaletteItem[]>(() =>
  (invoicesQuery.data.value?.data ?? []).slice(0, MAX_PER_GROUP).map((invoice) => ({
    key: `invoice:${invoice.id}`,
    label: invoice.invoice_number || invoice.account?.name || 'Invoice',
    hint: invoice.grand_total ? formatCurrency(Number(invoice.grand_total)) : undefined,
    go: () => router.push({ name: 'billing-invoice-detail', params: { id: invoice.id } }),
  })),
)

const secretItems = computed<PaletteItem[]>(() =>
  (secretsQuery.data.value?.data ?? []).slice(0, MAX_PER_GROUP).map((secret) => ({
    key: `secret:${secret.id}`,
    label: secret.name,
    hint: secret.profile || undefined,
    go: () => router.push({ name: 'mikrotik-secret-detail', params: { id: secret.id } }),
  })),
)

const groups = computed<PaletteGroup[]>(() => {
  const list: PaletteGroup[] = []
  if (canContacts.value && debounced.value.length >= MIN_REMOTE_CHARS) {
    list.push({
      id: 'contact',
      title: 'Kontak',
      items: contactItems.value,
      loading: contactsQuery.isFetching.value,
      error: contactsQuery.isError.value ? 'Gagal memuat kontak' : undefined,
    })
  }
  if (canDeals.value && debounced.value.length >= MIN_REMOTE_CHARS) {
    list.push({
      id: 'deal',
      title: 'Deal',
      items: dealItems.value,
      loading: dealsQuery.isFetching.value,
      error: dealsQuery.isError.value ? 'Gagal memuat deal' : undefined,
    })
  }
  if (canInvoices.value && debounced.value.length >= MIN_REMOTE_CHARS) {
    list.push({
      id: 'invoice',
      title: 'Invoice',
      items: invoiceItems.value,
      loading: invoicesQuery.isFetching.value,
      error: invoicesQuery.isError.value ? 'Gagal memuat invoice' : undefined,
    })
  }
  if (canSecrets.value && debounced.value.length >= MIN_REMOTE_CHARS) {
    list.push({
      id: 'secret',
      title: 'Akun PPPoE',
      items: secretItems.value,
      loading: secretsQuery.isFetching.value,
      error: secretsQuery.isError.value ? 'Gagal memuat akun PPPoE' : undefined,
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
    placeholder="Cari menu, kontak, deal, invoice..."
    empty-hint="Ketik untuk mencari menu, kontak, deal, invoice, atau akun PPPoE"
    :groups="groups"
    @update:term="term = $event"
    @close="hide"
    @select="onSelect"
  />
</template>
