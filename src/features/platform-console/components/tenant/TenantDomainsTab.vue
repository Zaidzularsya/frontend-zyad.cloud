<script setup lang="ts">
import BaseCard from '@/components/ui/BaseCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import DummyDataBadge from '@/features/platform-console/components/DummyDataBadge.vue'
import { isConsoleDummyEnabled } from '@/features/platform-console/dummy/flag'
import { sampleTenantDomains } from '@/features/platform-console/dummy/tenants'
import { computed } from 'vue'

import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'

import TenantDomainSummary from './TenantDomainSummary.vue'

const props = defineProps<{ tenant: PlatformOrganizationDetail }>()

const STATUS: Record<string, { tone: Tone; label: string }> = {
  active: { tone: 'success', label: 'Aktif' },
  pending: { tone: 'warning', label: 'Menunggu' },
  failed: { tone: 'danger', label: 'Gagal' },
}
const SSL: Record<string, { tone: Tone; label: string }> = {
  active: { tone: 'success', label: 'SSL aktif' },
  pending: { tone: 'warning', label: 'SSL menunggu' },
  not_required: { tone: 'neutral', label: 'SSL tidak perlu' },
  failed: { tone: 'danger', label: 'SSL gagal' },
}

const dummy = isConsoleDummyEnabled()
// DUMMY(P-08): hanya dibaca bila flag aktif
const rows = computed(() => (dummy ? sampleTenantDomains(props.tenant.organization.slug) : []))
</script>

<template>
  <BaseCard>
    <p class="mb-4 text-sm">Domain: <TenantDomainSummary :domains="tenant.domains" /></p>
    <template v-if="dummy">
      <div class="mb-3 flex items-center gap-2">
        <h2 class="text-base font-semibold">Daftar domain</h2>
        <DummyDataBadge pending-id="P-08" />
      </div>
      <ul class="divide-y text-sm">
        <li v-for="d in rows" :key="d.host" class="flex flex-wrap items-center gap-2 py-2">
          <span class="font-medium">{{ d.host }}</span>
          <span class="text-gray-500">{{ d.type === 'custom' ? 'Custom' : 'Subdomain' }}</span>
          <StatusBadge v-if="d.primary" tone="info" label="Utama" />
          <StatusBadge :tone="STATUS[d.status]!.tone" :label="STATUS[d.status]!.label" />
          <StatusBadge :tone="SSL[d.ssl]!.tone" :label="SSL[d.ssl]!.label" />
        </li>
      </ul>
    </template>
    <EmptyState v-else title="Daftar domain belum tersedia." description="Menunggu API (P-08)." />
  </BaseCard>
</template>
