<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ChevronDown, FileText, ShieldQuestion, UserCircle2, X } from 'lucide-vue-next'

import { platformMenuGroups, customerMenuGroups } from '@/config/menu'
import { filterMenuByPermission } from '@/config/menu-filter'
import type { MenuChildItem, MenuItem } from '@/config/menu'
import type { LandingMenuTone } from '@/features/landing/builder/config/landing-menu'
import { usePendingPayoutCountQuery } from '@/features/platform-console/api/dashboard.queries'
import { useModerationSummaryQuery } from '@/features/social-moderation/api/moderation.queries'
import { useHiddenFeatures } from '@/features/entitlements/composables/useHiddenFeatures'
import { filterMenuByEntitlement } from '@/features/entitlements/utils/menu-filter'
import OrganizationMenu from '@/components/layout/OrganizationMenu.vue'
import { hasPermission } from '@/lib/permission'
import { useAppStore } from '@/stores/app.store'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'
import { useRoute } from 'vue-router'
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
const openMenus = ref(new Set<string>(['Landing Page']))

const isFeatureHidden = useHiddenFeatures()

const isPlatformMode = computed(() => route.path.startsWith('/platform'))
const showFooter = computed(
  () =>
    isPlatformMode.value ||
    hasPermission(auth.user?.permissions ?? [], 'organization.billing.read'),
)

// Badge for the "Moderasi Sosial" menu; only fetched for users allowed to moderate.
const moderationSummary = useModerationSummaryQuery(
  () => isPlatformMode.value && auth.can('platform.social.moderate'),
)
// Badge "Dana Tenant": rekening payout menunggu verifikasi (settlement.manage, mode platform).
const pendingPayouts = usePendingPayoutCountQuery(() => isPlatformMode.value)
function badgeCount(item: MenuItem): number {
  if (item.badge === 'social-open-reports') return moderationSummary.data.value?.open_reports ?? 0
  if (item.badge === 'payout-pending') return pendingPayouts.data.value ?? 0
  return 0
}
function badgeLabel(item: MenuItem): string {
  if (item.badge === 'social-open-reports') return `${badgeCount(item)} laporan terbuka`
  if (item.badge === 'payout-pending') return `${badgeCount(item)} rekening menunggu verifikasi`
  return String(badgeCount(item))
}
function samplePendingId(item: MenuItem): string {
  return item.badge === 'notification-failed' ? dummySidebarBadgePending[item.badge] : ''
}
// Badge contoh (bukan data nyata): hanya bila flag dummy aktif.
function sampleBadgeCount(item: MenuItem): number {
  if (!isPlatformMode.value || !isConsoleDummyEnabled()) return 0
  if (item.badge === 'notification-failed') return dummySidebarBadges[item.badge]
  return 0
}

const sidebarGroups = useSidebarGroups()
function groupHasActiveRoute(items: (MenuItem | MenuChildItem)[]): boolean {
  return items.some(
    (item) =>
      item.route === route.name ||
      (Array.isArray(item.children) && groupHasActiveRoute(item.children)),
  )
}
// Hanya mode platform yang bisa dilipat; grup berisi route aktif selalu terbuka.
function isGroupCollapsed(group: { label: string; items: MenuItem[] }): boolean {
  return (
    isPlatformMode.value &&
    sidebarGroups.isCollapsed(group.label) &&
    !groupHasActiveRoute(group.items)
  )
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
  const groups = filterMenuByEntitlement(
    route.path.startsWith('/platform') ? platformMenuGroups : customerMenuGroups,
    isFeatureHidden,
  )
  return filterMenuByPermission(groups, auth.user?.permissions ?? [])
})

function itemKey(item: MenuItem | MenuChildItem, parentKey = '') {
  return parentKey ? `${parentKey}/${item.label}` : item.label
}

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
    (hasChildren(item) && item.children.some((child) => child.route === route.name))
  )
}

function closeMobileSidebar() {
  app.sidebarOpen = false
}
</script>

<template>
  <aside
    class="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r bg-white transition-transform duration-200 dark:bg-gray-950 lg:translate-x-0"
    :class="[
      app.sidebarOpen ? 'translate-x-0' : '-translate-x-full',
      isPlatformMode ? 'border-t-4 border-t-indigo-500' : '',
    ]"
  >
    <div class="flex h-18 items-center justify-between border-b px-5">
      <RouterLink
        :to="{ name: isPlatformMode ? 'platform-dashboard' : 'dashboard' }"
        class="flex items-center gap-3"
      >
        <span
          v-if="isPlatformMode"
          class="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#00003c]"
        >
          <svg
            viewBox="0 0 540 270"
            xmlns="http://www.w3.org/2000/svg"
            class="h-6 w-auto"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="sidebarBrandMarkLeft" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#7DD3FC" />
                <stop offset="100%" stop-color="#2563EB" />
              </linearGradient>
              <linearGradient id="sidebarBrandMarkCenter" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#5EEAD4" />
                <stop offset="100%" stop-color="#22D3EE" />
              </linearGradient>
              <linearGradient id="sidebarBrandMarkRight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#BAE6FD" />
                <stop offset="100%" stop-color="#2DD4BF" />
              </linearGradient>
              <linearGradient id="sidebarBrandMarkDot" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#67E8F9" />
                <stop offset="100%" stop-color="#5EEAD4" />
              </linearGradient>
            </defs>
            <path
              d="M 50 240 L 210 240 A 20 20 0 0 0 230 220 L 230 215 A 100 100 0 0 0 30 215 L 30 220 A 20 20 0 0 0 50 240 Z"
              fill="url(#sidebarBrandMarkLeft)"
            />
            <path
              d="M 170 240 L 390 240 A 20 20 0 0 0 410 220 L 410 170 A 130 130 0 0 0 150 170 L 150 220 A 20 20 0 0 0 170 240 Z"
              fill="url(#sidebarBrandMarkCenter)"
            />
            <path
              d="M 351 240 L 489 240 A 16 16 0 0 0 505 224 L 505 215 A 85 85 0 0 0 335 215 L 335 224 A 16 16 0 0 0 351 240 Z"
              fill="url(#sidebarBrandMarkRight)"
            />
            <circle cx="445" cy="85" r="26" fill="url(#sidebarBrandMarkDot)" />
          </svg>
        </span>
        <span
          v-else
          class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-500 text-lg font-bold text-white"
        >
          {{ (tenant.activeTenant?.name || 'Zyad').charAt(0).toUpperCase() }}
        </span>
        <div class="min-w-0">
          <strong class="block truncate text-lg leading-5">{{
            isPlatformMode ? 'Zyad Cloud' : tenant.activeTenant?.name || 'Zyad Cloud'
          }}</strong>
          <small
            class="font-semibold uppercase tracking-wide"
            :class="isPlatformMode ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500'"
          >
            {{ isPlatformMode ? 'Super Admin Console' : 'Workspace Console' }}
          </small>
        </div>
      </RouterLink>
      <button
        class="rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-900 lg:hidden"
        @click="app.sidebarOpen = false"
      >
        <X class="size-5" />
      </button>
    </div>

    <nav class="scrollbar-soft flex-1 space-y-6 overflow-y-auto px-4 py-5 pb-6">
      <section v-for="group in visibleGroups" :key="group.label">
        <button
          v-if="group.label && isPlatformMode"
          type="button"
          class="mb-2 flex w-full items-center justify-between rounded-lg px-3 py-1 text-xs font-semibold uppercase tracking-wider text-gray-500 outline-none hover:text-gray-900 focus-visible:ring-4 focus-visible:ring-indigo-100 dark:text-gray-400 dark:hover:text-white dark:focus-visible:ring-indigo-900"
          :aria-expanded="!isGroupCollapsed(group)"
          :aria-controls="groupId(group.label)"
          @click="sidebarGroups.toggle(group.label)"
        >
          <span>{{ group.label }}</span>
          <ChevronDown
            class="size-4 shrink-0 transition-transform"
            :class="isGroupCollapsed(group) ? '-rotate-90' : ''"
            aria-hidden="true"
          />
        </button>
        <p
          v-else-if="group.label"
          class="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400"
        >
          {{ group.label }}
        </p>
        <div v-if="!isGroupCollapsed(group)" :id="groupId(group.label)" class="space-y-1">
          <div v-for="item in group.items" :key="item.label">
            <button
              v-if="item.children?.length"
              type="button"
              class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white"
              :class="
                isActive(item) ? 'bg-gray-100 text-gray-950 dark:bg-gray-900 dark:text-white' : ''
              "
              @click="toggleMenu(itemKey(item))"
            >
              <component :is="item.icon" class="size-5 shrink-0" />
              <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
              <ChevronDown
                class="size-4 shrink-0 text-gray-400 transition-transform"
                :class="isOpen(itemKey(item)) ? 'rotate-180' : ''"
              />
            </button>
            <RouterLink
              v-else-if="item.route"
              :to="{ name: item.route }"
              class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white"
              :active-class="
                isPlatformMode
                  ? '!bg-indigo-50 !text-indigo-600 dark:!bg-indigo-950/50'
                  : '!bg-brand-50 !text-brand-600 dark:!bg-brand-950'
              "
              @click="closeMobileSidebar"
            >
              <component :is="item.icon" class="size-5 shrink-0" />
              <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
              <span
                v-if="badgeCount(item) > 0"
                class="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white"
                :aria-label="badgeLabel(item)"
              >
                {{ badgeCount(item) }}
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
                  class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white"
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
            <ShieldQuestion class="size-4 shrink-0" />
            Privacy Policy
          </RouterLink>
          <RouterLink
            :to="{ name: 'legal-terms' }"
            target="_blank"
            class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-white"
          >
            <FileText class="size-4 shrink-0" />
            Terms and Conditions
          </RouterLink>
        </div>
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-900"
          @click="toggleMenu('account')"
        >
          <UserCircle2 class="size-5" />
          <span class="flex-1 text-left">Platform</span>
          <ChevronDown
            class="size-4 shrink-0 text-gray-400 transition-transform"
            :class="isOpen('account') ? 'rotate-180' : ''"
          />
        </button>
      </template>
      <OrganizationMenu v-else @navigate="closeMobileSidebar" />
    </div>
  </aside>
</template>
