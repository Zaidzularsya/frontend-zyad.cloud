<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import TabBar from '@/components/ui/TabBar.vue'
import { useTenantDetailQuery } from '@/features/platform-console/api/tenants.queries'
import { isConsoleDummyEnabled } from '@/features/platform-console/dummy/flag'
import { STATUS_TONE, statusLabel, typeLabel } from '@/features/platform-console/tenant-format'
import { visibleTenantTabs } from '@/features/platform-console/tenant-tabs'
import TenantActions from '@/features/platform-console/components/tenant/TenantActions.vue'
import TenantActivityTab from '@/features/platform-console/components/tenant/TenantActivityTab.vue'
import TenantDomainsTab from '@/features/platform-console/components/tenant/TenantDomainsTab.vue'
import TenantEntitlementsTab from '@/features/platform-console/components/tenant/TenantEntitlementsTab.vue'
import TenantMembersTab from '@/features/platform-console/components/tenant/TenantMembersTab.vue'
import TenantServiceAreasTab from '@/features/platform-console/components/tenant/TenantServiceAreasTab.vue'
import TenantStorageTab from '@/features/platform-console/components/tenant/TenantStorageTab.vue'
import TenantOverviewTab from '@/features/platform-console/components/tenant/TenantOverviewTab.vue'
import { useAuthStore } from '@/stores/auth.store'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const id = computed(() => {
  const raw = route.params.id
  return Array.isArray(raw) ? (raw[0] ?? '') : String(raw ?? '')
})
const query = useTenantDetailQuery(id)

const tabs = computed(() => visibleTenantTabs(auth.can, isConsoleDummyEnabled()))
const activeTab = computed(() => {
  const raw = Array.isArray(route.query.tab) ? route.query.tab[0] : route.query.tab
  return tabs.value.find((t) => t.key === raw)?.key ?? 'ringkasan'
})
const canSeeEntitlements = computed(() => tabs.value.some((t) => t.key === 'langganan'))
const activeLabel = computed(() => tabs.value.find((t) => t.key === activeTab.value)?.label ?? '')

function selectTab(key: string) {
  void router.replace({ query: { ...route.query, tab: key } })
}

// Tab tak dikenal atau tanpa izin: rapikan URL ke tab Ringkasan.
if (route.query.tab !== undefined && route.query.tab !== activeTab.value) {
  selectTab('ringkasan')
}

const notFound = computed(() => {
  const status = (query.error.value as { response?: { status?: number } } | null)?.response?.status
  return status === 404 || status === 422
})
</script>

<template>
  <div class="space-y-6">
    <div v-if="query.isPending.value" class="py-10 text-center text-sm text-gray-500" role="status">
      Memuat detail tenant...
    </div>

    <div v-else-if="query.isError.value && notFound" class="py-6" role="alert">
      <EmptyState
        title="Tenant tidak ditemukan"
        description="Tenant ini tidak ada atau sudah dihapus."
      >
        <template #actions>
          <RouterLink
            :to="{ name: 'platform-tenants' }"
            class="text-sm text-brand-600 underline dark:text-brand-400"
          >
            Kembali ke daftar tenant
          </RouterLink>
        </template>
      </EmptyState>
    </div>

    <div v-else-if="query.isError.value" class="py-10 text-center" role="alert">
      <p class="text-sm text-gray-600 dark:text-gray-300">Gagal memuat detail tenant.</p>
      <BaseButton class="mt-3" variant="secondary" @click="query.refetch()">Coba lagi</BaseButton>
    </div>

    <template v-else-if="query.data.value">
      <PageHeader
        :title="query.data.value.organization.name"
        :description="`${query.data.value.organization.slug} · ${typeLabel(query.data.value.organization.type)}`"
      >
        <div class="flex flex-wrap items-center gap-2">
          <StatusBadge
            :tone="STATUS_TONE[query.data.value.organization.status] ?? 'neutral'"
            :label="statusLabel(query.data.value.organization.status)"
          />
          <StatusBadge
            v-if="query.data.value.organization.type === 'platform'"
            tone="info"
            label="Org platform"
          />
          <TenantActions :tenant="query.data.value" />
        </div>
      </PageHeader>

      <TabBar
        :tabs="tabs"
        :model-value="activeTab"
        id-prefix="tenant-tab"
        @update:model-value="selectTab"
      />

      <section
        :id="`tenant-tab-panel-${activeTab}`"
        role="tabpanel"
        :aria-labelledby="`tenant-tab-tab-${activeTab}`"
        tabindex="0"
      >
        <TenantOverviewTab
          v-if="activeTab === 'ringkasan'"
          :tenant="query.data.value"
          :can-see-entitlements="canSeeEntitlements"
        />
        <TenantEntitlementsTab v-else-if="activeTab === 'langganan'" :tenant="query.data.value" />
        <TenantMembersTab v-else-if="activeTab === 'pengguna'" :tenant="query.data.value" />
        <TenantDomainsTab v-else-if="activeTab === 'domain'" :tenant="query.data.value" />
        <TenantActivityTab v-else-if="activeTab === 'aktivitas'" :tenant="query.data.value" />
        <TenantStorageTab v-else-if="activeTab === 'storage'" :tenant="query.data.value" />
        <TenantServiceAreasTab v-else-if="activeTab === 'area'" :tenant="query.data.value" />
        <p v-else class="text-sm text-gray-500">Konten tab {{ activeLabel }} menyusul.</p>
      </section>
    </template>
  </div>
</template>
