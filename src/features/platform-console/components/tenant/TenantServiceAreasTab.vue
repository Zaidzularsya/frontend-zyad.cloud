<script setup lang="ts">
import { computed } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { useTenantServiceAreasQuery } from '@/features/platform-console/api/tenants.queries'
import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import { useAuthStore } from '@/stores/auth.store'

const props = defineProps<{ tenant: PlatformOrganizationDetail }>()

const auth = useAuthStore()
const id = computed(() => props.tenant.organization.id)
const enabled = computed(() => auth.can('platform.organization.manage'))
const query = useTenantServiceAreasQuery(id, enabled)
const view = computed(() => query.data.value)
const parents = (r: { regency_name: string | null; province_name: string | null }) =>
  [r.regency_name, r.province_name].filter(Boolean).join(', ')
</script>

<template>
  <BaseCard>
    <p v-if="query.isPending.value" class="py-6 text-center text-sm text-gray-500" role="status">
      Memuat area layanan...
    </p>
    <div v-else-if="query.isError.value" class="py-6 text-center" role="alert">
      <p class="text-sm text-gray-600 dark:text-gray-300">Gagal memuat area layanan.</p>
      <BaseButton class="mt-3" variant="secondary" @click="query.refetch()">Coba lagi</BaseButton>
    </div>
    <template v-else-if="view">
      <div class="flex flex-wrap items-center gap-3 text-sm">
        <span data-testid="area-usage">
          {{ view.used }} dari {{ view.limit === null ? 'Tanpa batas' : view.limit }}
        </span>
        <StatusBadge v-if="view.over_limit" tone="warning" label="Melebihi kuota" />
      </div>
      <EmptyState v-if="!view.items.length" title="Tenant ini belum memilih area layanan." />
      <ul v-else class="mt-4 divide-y text-sm">
        <li v-for="region in view.items" :key="region.code" class="py-2">
          <p class="font-medium">{{ region.name }}</p>
          <p class="text-xs text-gray-500">
            {{ region.code }}<template v-if="parents(region)"> · {{ parents(region) }}</template>
          </p>
        </li>
      </ul>
      <p class="mt-4 text-xs text-gray-500">
        Hanya baca. Perubahan area layanan dilakukan tenant dari konsolnya sendiri.
      </p>
    </template>
  </BaseCard>
</template>
