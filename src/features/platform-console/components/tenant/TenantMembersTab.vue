<script setup lang="ts">
import BaseCard from '@/components/ui/BaseCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import DummyDataBadge from '@/features/platform-console/components/DummyDataBadge.vue'
import { isConsoleDummyEnabled } from '@/features/platform-console/dummy/flag'
import { sampleTenantMembers } from '@/features/platform-console/dummy/tenants'
import { computed } from 'vue'

import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import { formatDate } from '@/lib/utils'

const props = defineProps<{ tenant: PlatformOrganizationDetail }>()

const STATUS: Record<string, { tone: Tone; label: string }> = {
  active: { tone: 'success', label: 'Aktif' },
  invited: { tone: 'info', label: 'Diundang' },
  suspended: { tone: 'warning', label: 'Ditangguhkan' },
}

const dummy = isConsoleDummyEnabled()
// DUMMY(P-07): hanya dibaca bila flag aktif
const rows = computed(() => (dummy ? sampleTenantMembers(props.tenant.organization.id) : []))
const lastLogin = (v: string | null) => (v ? formatDate(v) : 'Belum pernah')
</script>

<template>
  <BaseCard>
    <template v-if="dummy">
      <div class="mb-4 flex items-center gap-2">
        <h2 class="text-base font-semibold">Anggota</h2>
        <DummyDataBadge pending-id="P-07" />
      </div>
      <div class="hidden overflow-x-auto md:block">
        <table class="w-full text-left text-sm">
          <thead class="text-gray-500">
            <tr>
              <th class="py-2 pr-4 font-medium">Nama</th>
              <th class="py-2 pr-4 font-medium">Email</th>
              <th class="py-2 pr-4 font-medium">Peran</th>
              <th class="py-2 pr-4 font-medium">Status</th>
              <th class="py-2 font-medium">Login terakhir</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in rows" :key="m.email" class="border-t">
              <td class="py-2 pr-4">{{ m.name }}</td>
              <td class="py-2 pr-4">{{ m.email }}</td>
              <td class="py-2 pr-4">{{ m.role }}</td>
              <td class="py-2 pr-4">
                <StatusBadge :tone="STATUS[m.status]!.tone" :label="STATUS[m.status]!.label" />
              </td>
              <td class="py-2">{{ lastLogin(m.lastLoginAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <ul class="space-y-3 md:hidden">
        <li v-for="m in rows" :key="m.email" class="rounded-xl border p-3 text-sm">
          <p class="font-medium">{{ m.name }}</p>
          <p class="text-gray-500">{{ m.email }}</p>
          <p class="mt-1">{{ m.role }}</p>
          <div class="mt-2 flex items-center justify-between">
            <StatusBadge :tone="STATUS[m.status]!.tone" :label="STATUS[m.status]!.label" />
            <span class="text-xs text-gray-500">{{ lastLogin(m.lastLoginAt) }}</span>
          </div>
        </li>
      </ul>
    </template>
    <EmptyState
      v-else
      title="Daftar anggota tenant belum tersedia."
      description="Menunggu API (P-07)."
    />
  </BaseCard>
</template>
