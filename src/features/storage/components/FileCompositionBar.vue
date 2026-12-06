<script setup lang="ts">
import { computed } from 'vue'
import type { StorageSummary } from '../api/storage.api'
import { formatBytes } from '../utils/formatBytes'
import { CATEGORY_META, LANDING_MEDIA_COLOR } from '../utils/fileTypes'

const props = defineProps<{ summary: StorageSummary }>()

const segments = computed(() => {
  const all = [
    ...props.summary.categories.map((c) => ({
      key: c.key as string,
      label: CATEGORY_META[c.key].label,
      color: CATEGORY_META[c.key].color,
      bytes: c.size_bytes,
    })),
    {
      key: 'landing_media',
      label: 'Media landing',
      color: LANDING_MEDIA_COLOR,
      bytes: props.summary.landing_media.size_bytes,
    },
  ]
  return all.filter((s) => s.bytes > 0)
})

const total = computed(() => props.summary.used_bytes)

const ariaLabel = computed(() => {
  if (segments.value.length === 0) return 'Belum ada file tersimpan'
  return `Komposisi storage: ${segments.value.map((s) => `${s.label} ${formatBytes(s.bytes)}`).join(', ')}`
})

function width(bytes: number): string {
  return `${total.value > 0 ? (bytes / total.value) * 100 : 0}%`
}
</script>

<template>
  <div>
    <div
      role="img"
      :aria-label="ariaLabel"
      class="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"
    >
      <span
        v-for="segment in segments"
        :key="segment.key"
        :data-testid="`segment-${segment.key}`"
        class="h-full min-w-1 first:rounded-l-full last:rounded-r-full"
        :style="{ width: width(segment.bytes), backgroundColor: segment.color }"
      />
    </div>
    <ul v-if="segments.length" class="mt-2 flex flex-wrap gap-x-4 gap-y-1">
      <li
        v-for="segment in segments"
        :key="segment.key"
        class="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300"
      >
        <span
          class="size-2 rounded-full"
          :style="{ backgroundColor: segment.color }"
          aria-hidden="true"
        />
        {{ segment.label }}
      </li>
    </ul>
  </div>
</template>
