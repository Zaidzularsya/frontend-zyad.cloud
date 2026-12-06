<script setup lang="ts">
import { computed } from 'vue'
import type { StorageSummary } from '../api/storage.api'
import { formatBytes } from '../utils/formatBytes'
import { CATEGORY_META, LANDING_MEDIA_COLOR, type ColorPair } from '../utils/fileTypes'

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

const ariaLabel = computed(() => {
  if (segments.value.length === 0) return 'Belum ada file tersimpan'
  return `Komposisi storage: ${segments.value.map((s) => `${s.label} ${formatBytes(s.bytes)}`).join(', ')}`
})

function colorVars(color: ColorPair) {
  return { '--seg-l': color.light, '--seg-d': color.dark }
}

// Lebar relatif terhadap jumlah segmen yang tampil (bukan used_bytes): flex-grow proporsional
// membagi sisa lebar setelah celah, sehingga bar penuh dan segmen terakhir tidak terpotong.
function segmentStyle(segment: { bytes: number; color: ColorPair }) {
  return { flexGrow: segment.bytes, flexBasis: '0px', ...colorVars(segment.color) }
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
        class="h-full min-w-1 bg-(--seg-l) first:rounded-l-full last:rounded-r-full dark:bg-(--seg-d)"
        :style="segmentStyle(segment)"
      />
    </div>
    <ul v-if="segments.length" class="mt-2 flex flex-wrap gap-x-4 gap-y-1">
      <li
        v-for="segment in segments"
        :key="segment.key"
        class="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300"
      >
        <span
          class="size-2 rounded-full bg-(--seg-l) dark:bg-(--seg-d)"
          :style="colorVars(segment.color)"
          aria-hidden="true"
        />
        {{ segment.label }}
      </li>
    </ul>
  </div>
</template>
