<script setup lang="ts">
import { computed, ref } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import DataPagination from '@/components/ui/DataPagination.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { useTenantAuditQuery } from '@/features/platform-console/api/tenants.queries'
import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import { formatDate } from '@/lib/utils'

const props = defineProps<{ tenant: PlatformOrganizationDetail }>()

const id = computed(() => props.tenant.organization.id)
const page = ref(1)
const query = useTenantAuditQuery(id, page, ref(true))

const rows = computed(() => query.data.value?.data ?? [])
const total = computed(() => query.data.value?.meta?.total ?? 0)
const shortId = (v?: string) => (v ? v.slice(0, 8) : '-')
</script>

<template>
  <BaseCard>
    <p v-if="query.isPending.value" class="py-6 text-center text-sm text-gray-500" role="status">
      Memuat aktivitas...
    </p>
    <div v-else-if="query.isError.value" class="py-6 text-center" role="alert">
      <p class="text-sm text-gray-600 dark:text-gray-300">Gagal memuat aktivitas.</p>
      <BaseButton class="mt-3" variant="secondary" @click="query.refetch()">Coba lagi</BaseButton>
    </div>
    <EmptyState v-else-if="!rows.length" title="Belum ada aktivitas tercatat untuk tenant ini." />
    <template v-else>
      <div class="hidden overflow-x-auto md:block">
        <table class="w-full text-left text-sm">
          <thead class="text-gray-500">
            <tr>
              <th class="py-2 pr-4 font-medium">Waktu</th>
              <th class="py-2 pr-4 font-medium">Peristiwa</th>
              <th class="py-2 font-medium">Aktor</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in rows" :key="log.id" class="border-t">
              <td class="py-2 pr-4 whitespace-nowrap">{{ formatDate(log.created_at) }}</td>
              <td class="py-2 pr-4">{{ log.module }}.{{ log.event }}</td>
              <td class="py-2" :title="log.actor_user_id">{{ shortId(log.actor_user_id) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul class="space-y-3 md:hidden" data-testid="activity-cards">
        <li v-for="log in rows" :key="log.id" class="rounded-xl border p-3 text-sm">
          <p class="text-xs text-gray-500">{{ formatDate(log.created_at) }}</p>
          <p class="mt-1 font-medium">{{ log.module }}.{{ log.event }}</p>
          <p class="mt-1 text-gray-500">Aktor: {{ shortId(log.actor_user_id) }}</p>
        </li>
      </ul>
      <DataPagination
        v-model:page="page"
        class="mt-4"
        :per-page="20"
        :total="total"
        :per-page-options="[20]"
        item-label="aktivitas"
      />
    </template>
  </BaseCard>
</template>
