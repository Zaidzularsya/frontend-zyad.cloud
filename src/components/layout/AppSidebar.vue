<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  ChevronDown,
  FileText,
  HelpCircle,
  LifeBuoy,
  Lock,
  ShieldQuestion,
  UserCircle2,
  X,
} from 'lucide-vue-next'

import { isTalentHost } from '@/config/env'
import { platformMenuGroups, customerMenuGroups, talentMenuGroups } from '@/config/menu'
import { filterMenuByPermission } from '@/config/menu-filter'
import type { MenuChildItem, MenuItem } from '@/config/menu'
import type { LandingMenuTone } from '@/features/landing/builder/config/landing-menu'
import { usePendingPayoutCountQuery } from '@/features/platform-console/api/dashboard.queries'
import { useModerationSummaryQuery } from '@/features/social-moderation/api/moderation.queries'
import {
  useTenantMikrotikTaskSummaryQuery,
  useTenantNewSubmissionsCountQuery,
  useTenantReceivableOverviewQuery,
  useTenantRoutersQuery,
} from '@/features/tenant-console/api/dashboard.queries'
import { useHiddenFeatures } from '@/features/entitlements/composables/useHiddenFeatures'
import { filterMenuByEntitlement } from '@/features/entitlements/utils/menu-filter'
import OrganizationMenu from '@/components/layout/OrganizationMenu.vue'
import BrandLogo from '@/features/branding/components/BrandLogo.vue'
import { hasPermission } from '@/lib/permission'
import { useAppStore } from '@/stores/app.store'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import { useTalentBatchContext } from '@/features/talent/composables/useTalentBatchContext'
import { useSidebarGroups } from '@/features/platform-console/composables/useSidebarGroups'
import { isConsoleDummyEnabled } from '@/features/platform-console/dummy/flag'
import {
  dummySidebarBadgePending,
  dummySidebarBadges,
} from '@/features/platform-console/dummy/sidebar-badges'

const app = useAppStore()
const auth = useAuthStore()
const tenant = useTenantStore()
const route = useRoute()
const openMenus = ref(new Set<string>())

const isPlatformMode = computed(() => route.path.startsWith('/platform'))
const isTalentMode = computed(
  () =>
    !isPlatformMode.value &&
    (isTalentHost() || route.path.startsWith('/app/talent') || route.meta?.talentArea === true),
)
const isTenantMode = computed(() => !isPlatformMode.value && !isTalentMode.value)
const isFeatureHidden = useHiddenFeatures(() => !isTalentMode.value)
const showFooter = computed(
  () =>
    isPlatformMode.value ||
    isTalentMode.value ||
    (isTenantMode.value &&
      hasPermission(auth.user?.permissions ?? [], 'organization.billing.read')),
)

// Badge mode platform
const moderationSummary = useModerationSummaryQuery(
  () => isPlatformMode.value && auth.can('platform.social.moderate'),
)
const pendingPayouts = usePendingPayoutCountQuery(() => isPlatformMode.value)

// Context mode talent (multi-batch switcher, lock state, re-enrollment trigger)
const talentBatch = useTalentBatchContext(() => isTalentMode.value)

// Badge mode tenant (query key bersama Beranda, selalu ter-gate entitlement + permission)
const tenantReceivable = useTenantReceivableOverviewQuery(
  () => isTenantMode.value && auth.can('invoice.read'),
)
const tenantRouters = useTenantRoutersQuery(() => isTenantMode.value)
const tenantMikrotikTasks = useTenantMikrotikTaskSummaryQuery(() => isTenantMode.value)
const tenantNewSubmissions = useTenantNewSubmissionsCountQuery(() => isTenantMode.value)

function badgeCount(item: MenuItem): number {
  if (item.badge === 'social-open-reports') return moderationSummary.data.value?.open_reports ?? 0
  if (item.badge === 'payout-pending') return pendingPayouts.data.value ?? 0
  if (item.badge === 'tenant-overdue-invoices') {
    return tenantReceivable.data.value?.unpaid.overdue_count ?? 0
  }
  if (item.badge === 'mikrotik-unhealthy-routers') {
    const routers = tenantRouters.data.value ?? []
    return routers.filter((r) => r.last_check_status !== 'ok').length
  }
  if (item.badge === 'mikrotik-failed-tasks') {
    const summary = tenantMikrotikTasks.data.value
    if (!summary) return 0
    const failed = summary.counts?.failed ?? 0
    const pendingRestore = summary.oldest_pending_restore_at ? 1 : 0
    return failed + pendingRestore
  }
  if (item.badge === 'tenant-new-submissions') return tenantNewSubmissions.data.value ?? 0
  return 0
}

function badgeText(item: MenuItem): string {
  return String(badgeCount(item))
}

function badgeLabel(item: MenuItem): string {
  const text = badgeText(item)
  if (item.badge === 'social-open-reports') return `${text} laporan terbuka`
  if (item.badge === 'payout-pending') return `${text} rekening menunggu verifikasi`
  if (item.badge === 'tenant-overdue-invoices') return `${text} invoice melewati jatuh tempo`
  if (item.badge === 'mikrotik-unhealthy-routers') return `${text} router bermasalah`
  if (item.badge === 'mikrotik-failed-tasks') return `${text} tugas isolir perlu perhatian`
  if (item.badge === 'tenant-new-submissions') return `${text} kiriman formulir baru`
  return text
}

function samplePendingId(item: MenuItem): string {
  return item.badge === 'notification-failed' ? dummySidebarBadgePending[item.badge] : ''
}
// Badge contoh (bukan data nyata): hanya bila flag dummy aktif di mode platform.
function sampleBadgeCount(item: MenuItem): number {
  if (!isPlatformMode.value || !isConsoleDummyEnabled()) return 0
  if (item.badge === 'notification-failed') return dummySidebarBadges[item.badge]
  return 0
}

const platformSidebarGroups = useSidebarGroups('platform-sidebar-groups')
const tenantSidebarGroups = useSidebarGroups('tenant-sidebar-groups')
const talentSidebarGroups = useSidebarGroups('talent-sidebar-groups')
const activeSidebarGroups = computed(() => {
  if (isPlatformMode.value) return platformSidebarGroups
  if (isTalentMode.value) return talentSidebarGroups
  return tenantSidebarGroups
})

function groupHasActiveRoute(items: (MenuItem | MenuChildItem)[]): boolean {
  return items.some(
    (item) =>
      item.route === route.name ||
      // Halaman turunan (form, detail) menunjuk menu induknya lewat meta.
      (item.route !== undefined && item.route === route.meta?.menu) ||
      (Array.isArray(item.children) && groupHasActiveRoute(item.children)),
  )
}

// Grup yang memuat route aktif selalu terbuka agar lokasi pengguna tetap terlihat.
function isGroupCollapsed(group: { label: string; items: MenuItem[] }): boolean {
  return activeSidebarGroups.value.isCollapsed(group.label) && !groupHasActiveRoute(group.items)
}

function groupId(label: string) {
  return `sidebar-group-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
}

function hasChildren(
  item: MenuItem | MenuChildItem,
): item is MenuItem & { children: MenuChildItem[] } {
  return Array.isArray(item.children) && item.children.length > 0
}

const visibleGroups = computed(() => {
  if (isTalentMode.value) {
    return talentMenuGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if (item.reenrollAction) return Boolean(talentBatch.eligibleOpenBatch.value)
          return true
        }),
      }))
      .filter((group) => group.items.length > 0)
  }
  const groups = filterMenuByEntitlement(
    isPlatformMode.value ? platformMenuGroups : customerMenuGroups,
    isFeatureHidden,
  )
  return filterMenuByPermission(groups, auth.user?.permissions ?? [])
})

function isTalentItemLocked(item: MenuItem): boolean {
  if (!isTalentMode.value || !item.batchScoped) return false
  // Status & Tahapan stays unlocked so talent always sees the conditional Onboarding Jumbotron or enrollment summary.
  if (item.route === 'talent-status') return false
  if (talentBatch.isProgramLocked.value) return true
  return isTalentStatusLocked(item)
}

// Terdaftar tetapi bagian ini belum terbuka untuk statusnya. Halamannya tetap bisa dibuka untuk
// membaca alasannya, dan riwayat batch tetap memakai label Arsip.
function isTalentStatusLocked(item: MenuItem): boolean {
  const entry = talentBatch.selectedEntry.value
  if (!entry?.application || entry.isHistory) return false
  const { material_phases, task_phases } = talentBatch.access.value
  if (item.route === 'talent-curriculum') return material_phases.length === 0
  if (item.route === 'talent-tasks') return task_phases.length === 0
  return false
}

function talentLockTooltip(item: MenuItem): string | undefined {
  if (!isTalentItemLocked(item)) return undefined
  if (!talentBatch.isProgramLocked.value) {
    return `Belum terbuka untuk status ${talentBatch.selectedEntry.value?.badgeLabel}`
  }
  const label = talentBatch.selectedEntry.value?.shortLabel || 'Batch Baru'
  return `Enroll ${label} untuk membuka akses`
}

function handleTalentReenrollClick() {
  closeMobileSidebar()
  const target = talentBatch.eligibleOpenBatch.value
  if (!target) return
  talentBatch.selectBatch(target.batch.id)
  talentBatch.openReenroll(target.batch.id)
}

function itemKey(item: MenuItem | MenuChildItem, parentKey = '') {
  return parentKey ? `${parentKey}/${item.label}` : item.label
}

// Otomatis membuka submenu bersarang yang memuat route aktif (menutup PB-16 untuk kedua mode).
watch(
  [() => route.name, () => route.meta?.menu, visibleGroups],
  () => {
    let changed = false
    const next = new Set(openMenus.value)
    for (const group of visibleGroups.value) {
      for (const item of group.items) {
        if (hasChildren(item) && groupHasActiveRoute(item.children)) {
          const key = itemKey(item)
          if (!next.has(key)) {
            next.add(key)
            changed = true
          }
        }
      }
    }
    if (changed) openMenus.value = next
  },
  { immediate: true },
)

const toneTextClasses: Record<LandingMenuTone, string> = {
  sky: 'text-sky-500 dark:text-sky-400',
  violet: 'text-violet-500 dark:text-violet-400',
  emerald: 'text-emerald-500 dark:text-emerald-400',
  amber: 'text-amber-500 dark:text-amber-400',
  rose: 'text-rose-500 dark:text-rose-400',
  cyan: 'text-cyan-500 dark:text-cyan-400',
  slate: 'text-slate-500 dark:text-slate-400',
}

function iconToneClass(tone?: string) {
  if (!tone) return 'text-gray-400 dark:text-gray-500'
  return toneTextClasses[tone as LandingMenuTone]
}

function isOpen(key: string) {
  return openMenus.value.has(key)
}

function toggleMenu(key: string) {
  const nextOpenMenus = new Set(openMenus.value)
  if (nextOpenMenus.has(key)) {
    nextOpenMenus.delete(key)
  } else {
    nextOpenMenus.add(key)
  }
  openMenus.value = nextOpenMenus
}

function isActive(item: MenuItem | MenuChildItem): boolean {
  return (
    item.route === route.name ||
    (item.route !== undefined && item.route === route.meta?.menu) ||
    (hasChildren(item) && groupHasActiveRoute(item.children))
  )
}

function closeMobileSidebar() {
  app.sidebarOpen = false
}
</script>

<template>
  <aside
    class="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r bg-white transition-transform duration-200 dark:bg-gray-950 lg:translate-x-0"
    :class="app.sidebarOpen ? 'translate-x-0' : '-translate-x-full'"
  >
    <div class="flex h-18 items-center justify-between border-b px-5">
      <RouterLink
        :to="{
          name: isPlatformMode
            ? 'platform-dashboard'
            : isTalentMode
              ? 'talent-dashboard'
              : 'dashboard',
        }"
        class="flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <BrandLogo v-if="isPlatformMode || isTalentMode" class="h-6 w-auto shrink-0" />
        <span
          v-else
          class="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-500 text-base font-bold text-white"
        >
          {{ (tenant.activeTenant?.name || 'Zyad').charAt(0).toUpperCase() }}
        </span>
        <div class="min-w-0">
          <span
            class="block truncate text-base font-bold leading-tight tracking-tight text-gray-900 dark:text-white"
            >{{
              isPlatformMode
                ? 'Zyad Cloud'
                : isTalentMode
                  ? 'Zyad Talent'
                  : tenant.activeTenant?.name || 'Zyad Cloud'
            }}</span
          >
          <span
            class="mt-0.5 block truncate text-[11px] font-semibold uppercase tracking-wider"
            :class="
              isPlatformMode || isTalentMode
                ? 'text-brand-600 dark:text-brand-400'
                : 'text-gray-500 dark:text-gray-400'
            "
          >
            {{
              isPlatformMode
                ? 'Super Admin Console'
                : isTalentMode
                  ? 'Portal Talent'
                  : 'Workspace Console'
            }}
          </span>
        </div>
      </RouterLink>
      <button
        type="button"
        aria-label="Tutup menu"
        class="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-gray-900 lg:hidden"
        @click="app.sidebarOpen = false"
      >
        <X class="size-5" aria-hidden="true" />
      </button>
    </div>

    <nav
      aria-label="Menu utama"
      class="scrollbar-soft flex-1 space-y-6 overflow-y-auto px-4 py-5 pb-6"
    >
      <section v-for="group in visibleGroups" :key="group.label">
        <button
          v-if="group.label"
          type="button"
          class="mb-2 flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-gray-500 outline-none hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-gray-400 dark:hover:text-white"
          :aria-expanded="!isGroupCollapsed(group)"
          :aria-controls="groupId(group.label)"
          @click="activeSidebarGroups.toggle(group.label)"
        >
          <span>{{ group.label }}</span>
          <ChevronDown
            class="size-4 shrink-0 transition-transform"
            :class="isGroupCollapsed(group) ? '-rotate-90' : ''"
            aria-hidden="true"
          />
        </button>
        <div v-if="!isGroupCollapsed(group)" :id="groupId(group.label)" class="space-y-1">
          <div v-for="item in group.items" :key="item.label">
            <RouterLink
              v-if="item.reenrollAction && !talentBatch.masterProfile.value"
              :to="{ name: 'talent-onboarding' }"
              data-testid="sidebar-reenroll-cta"
              class="flex w-full items-center gap-3 rounded-xl border border-sky-200 bg-gradient-to-r from-sky-50 to-teal-50/70 px-3 py-2.5 text-left text-sm font-bold text-[#0369A1] shadow-2xs outline-none transition hover:border-[#0369A1]/50 hover:from-sky-100 hover:to-teal-50 focus-visible:ring-2 focus-visible:ring-[#0369A1] dark:border-sky-800 dark:from-sky-950/60 dark:to-teal-950/40 dark:text-sky-200"
              @click="closeMobileSidebar"
            >
              <component :is="item.icon" class="size-5 shrink-0" aria-hidden="true" />
              <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
              <span
                class="shrink-0 rounded-full bg-[#0369A1] px-2 py-0.5 text-[10px] font-extrabold text-white"
              >
                {{ talentBatch.eligibleOpenBatch.value?.shortLabel || 'Baru' }}
              </span>
            </RouterLink>
            <button
              v-else-if="item.reenrollAction"
              type="button"
              data-testid="sidebar-reenroll-cta"
              class="flex w-full items-center gap-3 rounded-xl border border-sky-200 bg-gradient-to-r from-sky-50 to-teal-50/70 px-3 py-2.5 text-left text-sm font-bold text-[#0369A1] shadow-2xs outline-none transition hover:border-[#0369A1]/50 hover:from-sky-100 hover:to-teal-50 focus-visible:ring-2 focus-visible:ring-[#0369A1] dark:border-sky-800 dark:from-sky-950/60 dark:to-teal-950/40 dark:text-sky-200"
              @click="handleTalentReenrollClick"
            >
              <component :is="item.icon" class="size-5 shrink-0" aria-hidden="true" />
              <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
              <span
                class="shrink-0 rounded-full bg-[#0369A1] px-2 py-0.5 text-[10px] font-extrabold text-white"
              >
                {{ talentBatch.eligibleOpenBatch.value?.shortLabel || 'Baru' }}
              </span>
            </button>
            <button
              v-else-if="item.children?.length"
              type="button"
              :aria-expanded="isOpen(itemKey(item))"
              class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-gray-600 outline-none hover:bg-gray-100 hover:text-gray-950 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white"
              :class="
                isActive(item) ? 'bg-gray-100 text-gray-950 dark:bg-gray-900 dark:text-white' : ''
              "
              @click="toggleMenu(itemKey(item))"
            >
              <component :is="item.icon" class="size-5 shrink-0" aria-hidden="true" />
              <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
              <ChevronDown
                class="size-4 shrink-0 text-gray-400 transition-transform"
                :class="isOpen(itemKey(item)) ? 'rotate-180' : ''"
                aria-hidden="true"
              />
            </button>
            <RouterLink
              v-else-if="item.route"
              :to="{ name: item.route }"
              :title="talentLockTooltip(item)"
              class="relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              :class="
                isTalentItemLocked(item)
                  ? 'text-gray-400 hover:bg-gray-50 hover:text-gray-600 dark:text-gray-500 dark:hover:bg-gray-900'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white'
              "
              :active-class="
                isPlatformMode
                  ? '!bg-indigo-50 !text-indigo-600 dark:!bg-indigo-950/50'
                  : isTalentMode
                    ? '!bg-sky-50 !font-semibold !text-[#0369A1] before:absolute before:top-2 before:bottom-2 before:left-0 before:w-1 before:rounded-r-full before:bg-[#0369A1] dark:!bg-sky-950/50 dark:!text-sky-300 dark:before:bg-sky-400'
                    : '!bg-brand-50 !text-brand-600 dark:!bg-brand-950'
              "
              @click="closeMobileSidebar"
            >
              <component :is="item.icon" class="size-5 shrink-0" aria-hidden="true" />
              <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
              <Lock
                v-if="isTalentItemLocked(item)"
                class="size-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                :aria-label="talentLockTooltip(item)"
              />
              <span
                v-else-if="isTalentMode && item.batchScoped && talentBatch.isHistoryReadOnly.value"
                class="shrink-0 rounded-md bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-500 dark:bg-gray-800 dark:text-gray-400"
              >
                Arsip
              </span>
              <span
                v-if="badgeCount(item) > 0"
                class="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold tabular-nums text-white"
                :aria-label="badgeLabel(item)"
              >
                {{ badgeText(item) }}
              </span>
              <span
                v-if="sampleBadgeCount(item) > 0"
                class="inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-amber-400 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-300"
                :title="`Belum terhubung ke API (${samplePendingId(item)})`"
                :aria-label="`${sampleBadgeCount(item)} perlu tindakan (data contoh)`"
              >
                {{ sampleBadgeCount(item) }}
                <span class="font-medium" aria-hidden="true">contoh</span>
              </span>
            </RouterLink>

            <div
              v-if="item.children?.length && isOpen(itemKey(item))"
              class="mt-1 space-y-0.5 border-l border-gray-100 pl-4 dark:border-gray-800"
            >
              <template v-for="child in item.children" :key="itemKey(child, itemKey(item))">
                <RouterLink
                  v-if="child.route"
                  :to="{ name: child.route }"
                  class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 outline-none hover:bg-gray-100 hover:text-gray-950 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white"
                  :active-class="
                    isPlatformMode
                      ? '!bg-indigo-50 !text-indigo-600 dark:!bg-indigo-950/50'
                      : '!bg-brand-50 !text-brand-600 dark:!bg-brand-950'
                  "
                  @click="closeMobileSidebar"
                >
                  <component
                    :is="child.icon || item.icon"
                    class="size-4 shrink-0"
                    :class="iconToneClass(child.tone)"
                    aria-hidden="true"
                  />
                  <span class="min-w-0 flex-1 truncate">{{ child.label }}</span>
                </RouterLink>
              </template>
            </div>
          </div>
        </div>
      </section>
    </nav>

    <div v-if="showFooter" class="border-t p-4 pt-5">
      <template v-if="isPlatformMode">
        <div v-if="isOpen('account')" class="mb-2 space-y-1">
          <RouterLink
            :to="{ name: 'legal-privacy' }"
            target="_blank"
            class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white"
          >
            <ShieldQuestion class="size-4 shrink-0" aria-hidden="true" />
            Privacy Policy
          </RouterLink>
          <RouterLink
            :to="{ name: 'legal-terms' }"
            target="_blank"
            class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white"
          >
            <FileText class="size-4 shrink-0" aria-hidden="true" />
            Terms and Conditions
          </RouterLink>
        </div>
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium text-gray-700 outline-none hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-900"
          @click="toggleMenu('account')"
        >
          <UserCircle2 class="size-5" aria-hidden="true" />
          <span class="flex-1 text-left">Platform</span>
          <ChevronDown
            class="size-4 shrink-0 text-gray-400 transition-transform"
            :class="isOpen('account') ? 'rotate-180' : ''"
            aria-hidden="true"
          />
        </button>
      </template>
      <div v-else-if="isTalentMode" class="space-y-3">
        <!-- Batch yang sedang diikuti -->
        <div
          v-if="
            talentBatch.selectedEntry.value &&
            !talentBatch.selectedEntry.value.isProgramLocked &&
            !talentBatch.selectedEntry.value.isHistory
          "
          class="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50 to-teal-50/70 p-3.5 text-xs dark:border-sky-900/60 dark:from-sky-950/40 dark:to-teal-950/30"
        >
          <p class="truncate font-bold text-[#0B1F3A] dark:text-white">
            {{ talentBatch.selectedEntry.value.shortLabel }}
          </p>
          <p class="mt-1 text-[11px] font-medium text-gray-600 dark:text-gray-300">
            Status: {{ talentBatch.selectedEntry.value.badgeLabel }}
          </p>
        </div>

        <div class="space-y-1">
          <RouterLink
            :to="{ name: 'talent-help' }"
            class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white"
            @click="closeMobileSidebar"
          >
            <HelpCircle class="size-4 shrink-0" aria-hidden="true" />
            <span>Pusat Bantuan / FAQ</span>
          </RouterLink>
          <RouterLink
            :to="{ name: 'talent-support' }"
            class="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white"
            @click="closeMobileSidebar"
          >
            <LifeBuoy class="size-4 shrink-0" aria-hidden="true" />
            <span>Hubungi Support / Mentor</span>
          </RouterLink>
        </div>
      </div>
      <OrganizationMenu v-else @navigate="closeMobileSidebar" />
    </div>
  </aside>
</template>
