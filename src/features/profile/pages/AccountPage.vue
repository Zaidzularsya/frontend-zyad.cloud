<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { UserRound } from 'lucide-vue-next'

import { ACCOUNT_TABS, type AccountTab } from '@/app/account-redirects'
import PageHeader from '@/components/common/PageHeader.vue'
import TabBar from '@/components/ui/TabBar.vue'
import NotificationPreferencePanel from '@/features/notifications/components/NotificationPreferencePanel.vue'
import { useMeQuery } from '@/features/profile/api/profile.queries'
import SecurityTab from '@/features/profile/components/SecurityTab.vue'
import SessionsTab from '@/features/profile/components/SessionsTab.vue'

const tabs: { key: AccountTab; label: string }[] = [
  { key: 'keamanan', label: 'Keamanan' },
  { key: 'sesi', label: 'Sesi & Perangkat' },
  { key: 'notifikasi', label: 'Notifikasi' },
]

const router = useRouter()
const route = useRoute()
const meQuery = useMeQuery()

const isPlatformMode = computed(() => route.path.startsWith('/platform'))
const profileRoute = computed(() => (isPlatformMode.value ? 'platform-profile' : 'profile'))

const activeTab = computed<AccountTab>(() => {
  const raw = Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab
  return ACCOUNT_TABS.find((item) => item === raw) ?? 'keamanan'
})

function setTab(key: string) {
  void router.replace({
    query: { ...route.query, tab: key === 'keamanan' ? undefined : key },
  })
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Akun & keamanan"
      description="Kelola kata sandi, sesi perangkat, dan preferensi notifikasi kamu."
    >
      <template #actions>
        <RouterLink
          :to="{ name: profileRoute }"
          class="inline-flex h-10 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          <UserRound class="size-4 text-gray-500 dark:text-gray-400" aria-hidden="true" />
          Lihat profil
        </RouterLink>
      </template>
    </PageHeader>

    <TabBar
      :tabs="tabs"
      :model-value="activeTab"
      id-prefix="account"
      @update:model-value="setTab"
    />

    <div
      :id="`account-panel-${activeTab}`"
      role="tabpanel"
      :aria-labelledby="`account-tab-${activeTab}`"
    >
      <template v-if="activeTab === 'keamanan'">
        <SecurityTab v-if="meQuery.data.value" :me="meQuery.data.value" />
        <div
          v-else-if="meQuery.isError.value"
          class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
        >
          <span>Gagal memuat data akun. Periksa koneksi lalu coba lagi.</span>
          <button
            type="button"
            class="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-gray-900 dark:text-red-300"
            @click="meQuery.refetch?.()"
          >
            Muat ulang
          </button>
        </div>
        <div v-else class="space-y-4" aria-busy="true" aria-label="Memuat akun...">
          <div
            class="h-28 animate-pulse rounded-2xl border bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
          />
          <div
            class="h-28 animate-pulse rounded-2xl border bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
          />
          <div
            class="h-28 animate-pulse rounded-2xl border bg-gray-100/80 dark:border-gray-800 dark:bg-gray-900/60"
          />
        </div>
      </template>
      <SessionsTab v-else-if="activeTab === 'sesi'" />
      <NotificationPreferencePanel v-else mode="self" />
    </div>
  </div>
</template>
