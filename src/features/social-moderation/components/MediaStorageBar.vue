<script setup lang="ts">
import { computed } from 'vue'

import BaseCard from '@/components/ui/BaseCard.vue'
import type { SocialStorageUsage } from '@/features/social-moderation/types'
import { formatBytes } from '@/features/storage/utils/formatBytes'

const props = defineProps<{ usage: SocialStorageUsage | null | undefined }>()

// Yellow from 80%, red from 90% — the same thresholds that trigger the email warning.
const level = computed<'ok' | 'warn' | 'danger' | 'none'>(() => {
  const percent = props.usage?.percent
  if (percent === null || percent === undefined) return 'none'
  if (percent >= 90) return 'danger'
  if (percent >= 80) return 'warn'
  return 'ok'
})

const fillClass = computed(
  () =>
    ({
      ok: 'bg-brand-500',
      warn: 'bg-amber-500',
      danger: 'bg-red-600',
      none: '',
    })[level.value],
)

const fillWidth = computed(() => `${Math.min(props.usage?.percent ?? 0, 100)}%`)
</script>

<template>
  <BaseCard v-if="usage">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 class="font-semibold text-gray-900 dark:text-gray-100">Penyimpanan foto sosial</h2>
      <p class="text-sm text-gray-600 dark:text-gray-300">
        <template v-if="usage.percent !== null">
          {{ formatBytes(usage.total_bytes) }} dari {{ formatBytes(usage.cap_bytes) }} ({{
            usage.percent
          }}%)
        </template>
        <template v-else>{{ formatBytes(usage.total_bytes) }} terpakai, tanpa batas total</template>
      </p>
    </div>
    <div
      v-if="usage.percent !== null"
      data-test="storage-bar"
      :data-level="level"
      role="progressbar"
      aria-label="Pemakaian penyimpanan foto sosial"
      :aria-valuenow="usage.percent"
      aria-valuemin="0"
      aria-valuemax="100"
      class="mt-3 h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"
    >
      <div class="h-full rounded-full" :class="fillClass" :style="{ width: fillWidth }"></div>
    </div>
    <span v-else data-test="storage-bar" data-level="none" class="sr-only">Tanpa batas total</span>
    <dl class="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-600 dark:text-gray-300">
      <div class="flex gap-1.5">
        <dt>Aktif</dt>
        <dd class="font-medium text-gray-900 dark:text-gray-100">
          {{ formatBytes(usage.active_bytes) }}
        </dd>
      </div>
      <div class="flex gap-1.5">
        <dt>Karantina</dt>
        <dd class="font-medium text-gray-900 dark:text-gray-100">
          {{ formatBytes(usage.quarantine_bytes) }}
        </dd>
      </div>
      <div class="flex gap-1.5">
        <dt>Total</dt>
        <dd class="font-medium text-gray-900 dark:text-gray-100">
          {{ formatBytes(usage.total_bytes) }}
        </dd>
      </div>
    </dl>
  </BaseCard>
</template>
