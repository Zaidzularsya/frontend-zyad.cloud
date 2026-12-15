<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { upgradeTarget } from '@/features/entitlements/utils/upgrade'
import type { StorageSummary } from '../api/storage.api'
import { CATEGORY_META, type FileCategory, type FileIconKey } from '../utils/fileTypes'
import { formatBytes } from '../utils/formatBytes'
import FileCompositionBar from './FileCompositionBar.vue'
import FileTypeIcon from './FileTypeIcon.vue'

const props = defineProps<{
  summary: StorageSummary | undefined
  limitBytes?: number
  isFull: boolean
  loading: boolean
  canUpgrade: boolean
}>()

const CATEGORY_ICON: Record<FileCategory, FileIconKey> = {
  document: 'doc',
  image: 'image',
  video: 'video',
  audio: 'audio',
  archive: 'zip',
}

const limit = computed(() => {
  const value = props.limitBytes ?? props.summary?.limit_bytes ?? 0
  return value > 0 ? value : null
})

const used = computed(() => props.summary?.used_bytes ?? 0)

// pathLength=100 pada busur setengah lingkaran: dash langsung berupa persen.
const percent = computed(() => {
  if (limit.value === null) return 0
  return Math.min(100, Math.max(0, (used.value / limit.value) * 100))
})

const gaugeLabel = computed(() => {
  if (limit.value === null) {
    return props.isFull
      ? `Kuota penuh, ${formatBytes(used.value)} terpakai`
      : `${formatBytes(used.value)} terpakai, tanpa batas`
  }
  const text = `${formatBytes(used.value)} dari ${formatBytes(limit.value)} terpakai`
  return props.isFull ? `Kuota penuh, ${text}` : text
})

const rows = computed(() => {
  if (!props.summary) return []
  return [
    ...props.summary.categories.map((c) => ({
      key: c.key as string,
      label: CATEGORY_META[c.key].label,
      icon: CATEGORY_ICON[c.key],
      count: c.count,
      size: c.size_bytes,
    })),
    {
      key: 'landing_media',
      label: 'Media landing',
      icon: 'image' as FileIconKey,
      count: props.summary.landing_media.count,
      size: props.summary.landing_media.size_bytes,
    },
  ]
})
</script>

<template>
  <section class="flex h-full min-h-0 flex-col gap-4" aria-label="Ringkasan storage">
    <div
      v-if="loading || !summary"
      data-testid="summary-skeleton"
      class="flex min-h-0 flex-1 flex-col gap-4"
      aria-busy="true"
    >
      <div
        class="mx-auto h-24 w-48 animate-pulse motion-reduce:animate-none rounded-t-full bg-gray-100 dark:bg-gray-800"
      />
      <div
        class="h-2.5 animate-pulse motion-reduce:animate-none rounded-full bg-gray-100 dark:bg-gray-800"
      />
      <div
        v-for="n in 5"
        :key="n"
        class="h-9 animate-pulse motion-reduce:animate-none rounded-lg bg-gray-100 dark:bg-gray-800"
      />
    </div>

    <template v-else>
      <div class="flex flex-col items-center">
        <div class="relative w-full max-w-52">
          <svg
            data-testid="gauge"
            role="img"
            :aria-label="gaugeLabel"
            viewBox="0 0 120 68"
            class="w-full"
          >
            <path
              d="M10 60A50 50 0 0 1 110 60"
              pathLength="100"
              fill="none"
              stroke-width="10"
              stroke-linecap="round"
              class="stroke-gray-200 dark:stroke-gray-700"
            />
            <path
              v-if="percent > 0"
              data-testid="gauge-fill"
              d="M10 60A50 50 0 0 1 110 60"
              pathLength="100"
              fill="none"
              stroke-width="10"
              stroke-linecap="round"
              :stroke-dasharray="`${percent} 100`"
              :class="
                isFull ? 'stroke-red-600 dark:stroke-red-400' : 'stroke-sky-600 dark:stroke-sky-400'
              "
            />
          </svg>
          <div class="absolute inset-x-0 bottom-0 text-center">
            <p class="text-xl font-semibold text-gray-900 dark:text-white">
              {{ formatBytes(used) }}
            </p>
            <p
              class="text-xs"
              :class="
                isFull ? 'text-red-700 dark:text-red-300' : 'text-gray-600 dark:text-gray-300'
              "
            >
              {{
                isFull
                  ? 'kuota penuh'
                  : limit === null
                    ? 'tanpa batas'
                    : `dari ${formatBytes(limit)}`
              }}
            </p>
          </div>
        </div>
      </div>

      <FileCompositionBar :summary="summary" />

      <div class="relative min-h-0 flex-1">
        <ul
          class="storage-scroll h-full divide-y divide-gray-100 overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600 dark:divide-gray-800"
          tabindex="0"
          aria-label="Rekap per kategori"
        >
          <li v-for="row in rows" :key="row.key" class="flex items-center gap-3 py-2">
            <FileTypeIcon :icon-key="row.icon" :size="24" />
            <span class="min-w-0 flex-1 truncate text-sm text-gray-900 dark:text-white">
              {{ row.label }}
            </span>
            <span class="text-xs text-gray-600 dark:text-gray-300">{{ row.count }} file</span>
            <span class="w-16 text-right text-xs font-medium text-gray-900 dark:text-white">
              {{ formatBytes(row.size) }}
            </span>
          </li>
        </ul>
        <div
          class="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-white to-transparent dark:from-gray-900"
          aria-hidden="true"
        />
      </div>

      <div
        v-if="canUpgrade"
        class="flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 dark:border-sky-900 dark:bg-sky-950"
      >
        <p class="text-sm font-semibold text-gray-900 dark:text-white">Butuh ruang lebih?</p>
        <RouterLink
          :to="upgradeTarget()"
          data-testid="upgrade"
          class="shrink-0 rounded-lg bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
        >
          Upgrade plan
        </RouterLink>
      </div>
    </template>
  </section>
</template>

<style scoped>
.storage-scroll {
  scrollbar-width: none;
}
.storage-scroll::-webkit-scrollbar {
  display: none;
}
</style>
