<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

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
    />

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
        <p v-else-if="meQuery.isError.value" class="text-sm text-red-600">Gagal memuat profil.</p>
        <p v-else class="text-sm text-gray-500">Memuat profil...</p>
      </template>
      <SessionsTab v-else-if="activeTab === 'sesi'" />
      <NotificationPreferencePanel v-else mode="self" />
    </div>
  </div>
</template>
