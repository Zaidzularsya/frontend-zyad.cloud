<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import NotificationPreferencePanel from '@/features/notifications/components/NotificationPreferencePanel.vue'
import { useMeQuery } from '@/features/profile/api/profile.queries'
import ProfileInfoTab from '@/features/profile/components/ProfileInfoTab.vue'
import SecurityTab from '@/features/profile/components/SecurityTab.vue'
import SessionsTab from '@/features/profile/components/SessionsTab.vue'
import { useAuthStore } from '@/stores/auth.store'
import { useTenantStore } from '@/stores/tenant.store'

const tabs = [
  { key: 'profil', label: 'Profil' },
  { key: 'keamanan', label: 'Keamanan' },
  { key: 'sesi', label: 'Sesi & Perangkat' },
  { key: 'notifikasi', label: 'Notifikasi' },
] as const
type TabKey = (typeof tabs)[number]['key']

const auth = useAuthStore()
const tenant = useTenantStore()
const router = useRouter()
const route = useRoute()
const meQuery = useMeQuery()

const isPlatformMode = computed(() => route.path.startsWith('/platform'))

const activeTab = computed<TabKey>(() => {
  const raw = Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab
  return tabs.find((item) => item.key === raw)?.key ?? 'profil'
})

function setTab(key: TabKey) {
  void router.replace({ query: { ...route.query, tab: key === 'profil' ? undefined : key } })
}

const permissionCount = computed(() => auth.user?.permissions.length ?? 0)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Profil"
      description="Kelola identitas, keamanan akun, sesi, dan notifikasi kamu."
    />

    <div class="flex gap-1 overflow-x-auto border-b" role="tablist">
      <button
        v-for="item in tabs"
        :key="item.key"
        type="button"
        role="tab"
        :aria-selected="activeTab === item.key"
        class="whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium"
        :class="
          activeTab === item.key
            ? 'border-brand-600 text-brand-700 dark:text-brand-300'
            : 'border-transparent text-gray-500 hover:text-gray-700'
        "
        @click="setTab(item.key)"
      >
        {{ item.label }}
      </button>
    </div>

    <div v-show="activeTab === 'profil'" class="space-y-6">
      <BaseCard class="grid gap-3 sm:grid-cols-3">
        <div>
          <p class="text-sm text-gray-500">{{ isPlatformMode ? 'Mode' : 'Workspace aktif' }}</p>
          <p class="mt-1 font-semibold">
            {{
              isPlatformMode ? 'Super Admin Console' : tenant.activeTenant?.name || 'Belum dipilih'
            }}
          </p>
          <p class="text-xs text-gray-500">
            {{ isPlatformMode ? 'Akses platform-wide' : tenant.activeTenant?.slug || '-' }}
          </p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Permission</p>
          <p class="mt-1 font-semibold">{{ permissionCount }}</p>
          <p class="text-xs text-gray-500">Akses yang dimiliki user saat ini</p>
        </div>
        <div>
          <p class="text-sm text-gray-500">Masuk sebagai</p>
          <p class="mt-1 truncate font-semibold">{{ auth.user?.name || '-' }}</p>
          <p class="truncate text-xs text-gray-500">{{ auth.user?.email || '-' }}</p>
        </div>
      </BaseCard>

      <ProfileInfoTab v-if="meQuery.data.value" :me="meQuery.data.value" />
      <p v-else-if="meQuery.isError.value" class="text-sm text-red-600">Gagal memuat profil.</p>
      <p v-else class="text-sm text-gray-500">Memuat profil...</p>
    </div>

    <template v-if="activeTab === 'keamanan'">
      <SecurityTab v-if="meQuery.data.value" :me="meQuery.data.value" />
      <p v-else-if="meQuery.isError.value" class="text-sm text-red-600">Gagal memuat profil.</p>
      <p v-else class="text-sm text-gray-500">Memuat profil...</p>
    </template>
    <SessionsTab v-if="activeTab === 'sesi'" />
    <NotificationPreferencePanel v-if="activeTab === 'notifikasi'" mode="self" />
  </div>
</template>
