<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'

import BaseCard from '@/components/ui/BaseCard.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { PlatformOrganizationDetail } from '@/features/platform/api/organizations.api'
import { healthIssueLabel, healthLabel } from '@/features/platform-console/tenant-format'
import { formatDate } from '@/lib/utils'

import TenantDomainSummary from './TenantDomainSummary.vue'

defineProps<{ tenant: PlatformOrganizationDetail; canSeeEntitlements: boolean }>()
const route = useRoute()
</script>

<template>
  <BaseCard>
    <dl class="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
      <div>
        <dt class="text-gray-500">Zona waktu</dt>
        <dd>{{ tenant.organization.timezone || '-' }}</dd>
      </div>
      <div>
        <dt class="text-gray-500">Locale</dt>
        <dd>{{ tenant.organization.locale || '-' }}</dd>
      </div>
      <div>
        <dt class="text-gray-500">Region</dt>
        <dd>{{ tenant.organization.region || '-' }}</dd>
      </div>
      <div>
        <dt class="text-gray-500">Placement</dt>
        <dd>{{ tenant.organization.data_placement }} ({{ tenant.placement.status }})</dd>
      </div>
      <div>
        <dt class="text-gray-500">Dibuat</dt>
        <dd>{{ formatDate(tenant.organization.created_at) }}</dd>
      </div>
      <div>
        <dt class="text-gray-500">Diperbarui</dt>
        <dd>{{ formatDate(tenant.organization.updated_at) }}</dd>
      </div>
      <div class="sm:col-span-2">
        <dt class="text-gray-500">Kesehatan</dt>
        <dd class="mt-1 space-y-2">
          <StatusBadge
            :tone="healthLabel(tenant.health.status) === 'Sehat' ? 'success' : 'warning'"
            :label="healthLabel(tenant.health.status)"
          />
          <ul v-if="tenant.health.issues.length" class="list-disc pl-5">
            <li v-for="issue in tenant.health.issues" :key="issue">
              {{ healthIssueLabel(issue) }}
            </li>
          </ul>
          <p v-else class="text-gray-600 dark:text-gray-300">Tidak ada masalah terdeteksi.</p>
        </dd>
      </div>
      <div>
        <dt class="text-gray-500">Domain</dt>
        <dd><TenantDomainSummary :domains="tenant.domains" link /></dd>
      </div>
      <div>
        <dt class="text-gray-500">Entitlement</dt>
        <dd>
          <RouterLink
            v-if="canSeeEntitlements"
            :to="{ query: { ...route.query, tab: 'langganan' } }"
            class="text-brand-600 underline dark:text-brand-400"
          >
            {{ tenant.entitlements.active }} aktif dari {{ tenant.entitlements.total }}
          </RouterLink>
          <span v-else>
            {{ tenant.entitlements.active }} aktif dari {{ tenant.entitlements.total }}
          </span>
        </dd>
      </div>
    </dl>
  </BaseCard>
</template>
