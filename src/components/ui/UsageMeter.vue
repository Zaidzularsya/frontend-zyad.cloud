<script setup lang="ts">
import { computed } from 'vue'
import { usageTone } from './tone'

const props = defineProps<{
  label: string
  format: string
  percent?: number
  atLimit: boolean
  /** True only when the row truly has no limit; a missing meter alone is not "unlimited". */
  unlimited?: boolean
}>()

const tone = computed(() => usageTone(props.percent, props.atLimit, props.unlimited))
const barClass = computed(() =>
  tone.value === 'danger'
    ? 'bg-red-500'
    : tone.value === 'warning'
      ? 'bg-amber-500'
      : 'bg-brand-500',
)
</script>

<template>
  <div>
    <div class="flex items-center justify-between gap-3 text-sm">
      <span class="text-gray-700 dark:text-gray-300">{{ label }}</span>
      <span class="flex items-center gap-2">
        <span class="text-gray-900 dark:text-white">{{ format }}</span>
        <span
          v-if="tone === 'unlimited'"
          class="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300"
        >
          Tanpa batas
        </span>
        <span
          v-else-if="tone === 'danger'"
          class="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-500/15 dark:text-red-300"
        >
          penuh
        </span>
      </span>
    </div>
    <div
      v-if="percent !== undefined"
      role="progressbar"
      :aria-label="`Pemakaian ${label}`"
      :aria-valuenow="percent"
      aria-valuemin="0"
      aria-valuemax="100"
      class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"
    >
      <div
        class="h-full rounded-full"
        :class="barClass"
        :style="{ width: `${Math.min(100, Math.max(0, percent))}%` }"
      />
    </div>
  </div>
</template>
