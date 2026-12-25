<script setup lang="ts">
import { computed, ref } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import { useActiveFeaturesQuery } from '@/features/platform-console/api/tenants.queries'
import DummyDataBadge from '@/features/platform-console/components/DummyDataBadge.vue'
import EntitlementOverrideModal from '@/features/platform-console/components/tenant/EntitlementOverrideModal.vue'
import { isConsoleDummyEnabled } from '@/features/platform-console/dummy/flag'
import {
  sampleTenantContracts,
  sampleTenantEntitlements,
} from '@/features/platform-console/dummy/tenants'
import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import { formatDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'

const props = defineProps<{ tenant: PlatformOrganizationDetail }>()

const auth = useAuthStore()
const canOverride = computed(() => auth.can('platform.product.feature.read'))
const featuresQuery = useActiveFeaturesQuery(canOverride)
const modalOpen = ref(false)

const SOURCE: Record<string, string> = {
  contract: 'Kontrak',
  platform_override: 'Override platform',
  tenant_contract: 'Kontrak dari tenant',
  default: 'Paket gratis',
  free_plan: 'Paket gratis',
  base: 'Akses dasar',
}
const SOURCE_TONE: Record<string, Tone> = {
  contract: 'info',
  platform_override: 'warning',
  tenant_contract: 'info',
  default: 'neutral',
  free_plan: 'neutral',
  base: 'neutral',
}
const STATUS: Record<string, { tone: Tone; label: string }> = {
  active: { tone: 'success', label: 'Aktif' },
  inactive: { tone: 'neutral', label: 'Nonaktif' },
  ended: { tone: 'neutral', label: 'Berakhir' },
}

const dummy = isConsoleDummyEnabled()
const id = computed(() => props.tenant.organization.id)
// DUMMY(P-17) dan DUMMY(P-02): hanya dibaca bila flag aktif
const entitlements = computed(() => (dummy ? sampleTenantEntitlements(id.value) : []))
const contracts = computed(() => (dummy ? sampleTenantContracts(id.value) : []))
const summary = computed(() => props.tenant.entitlements)
</script>

<template>
  <div class="space-y-6">
    <BaseCard>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="text-sm">
          <p>
            <strong>{{ summary.active }}</strong> fitur aktif dari
            <strong>{{ summary.total }}</strong>
          </p>
          <p class="text-gray-500 dark:text-gray-400">
            Versi entitlement {{ summary.max_version }}
          </p>
        </div>
        <BaseButton
          v-if="canOverride"
          :disabled="!featuresQuery.data.value"
          @click="modalOpen = true"
        >
          Atur override fitur
        </BaseButton>
      </div>
      <p
        v-if="canOverride && featuresQuery.isError.value"
        role="alert"
        class="mt-2 text-sm text-red-600 dark:text-red-400"
      >
        Gagal memuat katalog fitur.
        <button type="button" class="underline" @click="featuresQuery.refetch()">Coba lagi</button>
      </p>
    </BaseCard>

    <BaseCard>
      <template v-if="dummy">
        <div class="mb-4 flex items-center gap-2">
          <h2 class="text-base font-semibold">Daftar fitur aktif</h2>
          <DummyDataBadge pending-id="P-17" />
        </div>
        <div class="hidden overflow-x-auto md:block">
          <table class="w-full text-left text-sm">
            <thead class="text-gray-500">
              <tr>
                <th class="py-2 pr-4 font-medium">Fitur</th>
                <th class="py-2 pr-4 font-medium">Sumber</th>
                <th class="py-2 pr-4 font-medium">Status</th>
                <th class="py-2 pr-4 font-medium">Batas</th>
                <th class="py-2 font-medium">Berlaku sampai</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="e in entitlements" :key="e.featureKey" class="border-t">
                <td class="py-2 pr-4">
                  {{ e.name }}
                  <span class="block text-xs text-gray-500">{{ e.featureKey }}</span>
                </td>
                <td class="py-2 pr-4">
                  <StatusBadge :tone="SOURCE_TONE[e.source]!" :label="SOURCE[e.source]!" />
                </td>
                <td class="py-2 pr-4">
                  <StatusBadge :tone="STATUS[e.status]!.tone" :label="STATUS[e.status]!.label" />
                </td>
                <td class="py-2 pr-4">{{ e.limit }}</td>
                <td class="py-2">{{ e.until ? formatDate(e.until) : 'Tanpa batas waktu' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <ul class="space-y-3 md:hidden">
          <li v-for="e in entitlements" :key="e.featureKey" class="rounded-xl border p-3 text-sm">
            <p class="font-medium">{{ e.name }}</p>
            <p class="text-xs text-gray-500">{{ e.featureKey }}</p>
            <div class="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge :tone="SOURCE_TONE[e.source]!" :label="SOURCE[e.source]!" />
              <StatusBadge :tone="STATUS[e.status]!.tone" :label="STATUS[e.status]!.label" />
            </div>
            <p class="mt-2">{{ e.limit }}</p>
            <p class="text-xs text-gray-500">
              {{ e.until ? formatDate(e.until) : 'Tanpa batas waktu' }}
            </p>
          </li>
        </ul>
      </template>
      <EmptyState
        v-else
        title="Daftar fitur per tenant belum tersedia."
        description="Menunggu API (P-17)."
      />
    </BaseCard>

    <BaseCard>
      <template v-if="dummy">
        <div class="mb-4 flex items-center gap-2">
          <h2 class="text-base font-semibold">Riwayat kontrak</h2>
          <DummyDataBadge pending-id="P-02" />
        </div>
        <div class="hidden overflow-x-auto md:block">
          <table class="w-full text-left text-sm">
            <thead class="text-gray-500">
              <tr>
                <th class="py-2 pr-4 font-medium">Nomor</th>
                <th class="py-2 pr-4 font-medium">Paket</th>
                <th class="py-2 pr-4 font-medium">Periode</th>
                <th class="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in contracts" :key="c.number" class="border-t">
                <td class="py-2 pr-4">{{ c.number }}</td>
                <td class="py-2 pr-4">{{ c.plan }}</td>
                <td class="py-2 pr-4">{{ c.period }}</td>
                <td class="py-2">
                  <StatusBadge :tone="STATUS[c.status]!.tone" :label="STATUS[c.status]!.label" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ul class="space-y-3 md:hidden">
          <li v-for="c in contracts" :key="c.number" class="rounded-xl border p-3 text-sm">
            <p class="font-medium">{{ c.number }}</p>
            <p>{{ c.plan }}</p>
            <p class="text-xs text-gray-500">{{ c.period }}</p>
            <div class="mt-2">
              <StatusBadge :tone="STATUS[c.status]!.tone" :label="STATUS[c.status]!.label" />
            </div>
          </li>
        </ul>
      </template>
      <EmptyState
        v-else
        title="Riwayat kontrak belum tersedia."
        description="Menunggu API (P-02)."
      />
    </BaseCard>

    <EntitlementOverrideModal
      v-if="canOverride"
      :open="modalOpen"
      :tenant-id="id"
      :features="featuresQuery.data.value ?? []"
      @close="modalOpen = false"
    />
  </div>
</template>
