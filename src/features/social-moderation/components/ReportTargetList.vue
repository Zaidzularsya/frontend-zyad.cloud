<script setup lang="ts">
import { computed } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import type {
  ModerationQueueItem,
  ModerationReportStatus,
  ModerationTargetType,
  QueueFilters,
} from '@/features/social-moderation/types'
import {
  MODERATION_STATE_LABELS,
  REPORT_REASON_LABELS,
  TARGET_TYPE_LABELS,
  reasonLabel,
} from '@/features/social-moderation/utils'
import { formatDate } from '@/lib/utils'

const props = defineProps<{
  items: ModerationQueueItem[]
  filters: QueueFilters
  selectedKey: string | null
  loading: boolean
  hasMore: boolean
  loadingMore: boolean
}>()

const emit = defineEmits<{
  (e: 'update:filters', value: QueueFilters): void
  (e: 'select', item: ModerationQueueItem): void
  (e: 'load-more'): void
}>()

// The API has no reason filter, so it narrows the rows that are already loaded.
const visibleItems = computed(() =>
  props.filters.reason
    ? props.items.filter((item) => (item.reasons[props.filters.reason] ?? 0) > 0)
    : props.items,
)

function patch(change: Partial<QueueFilters>) {
  emit('update:filters', { ...props.filters, ...change })
}

const selectClass =
  'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900'
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap gap-2">
      <label class="sr-only" for="mod-filter-status">Status</label>
      <select
        id="mod-filter-status"
        :class="selectClass"
        :value="filters.status"
        @change="
          patch({ status: ($event.target as HTMLSelectElement).value as ModerationReportStatus })
        "
      >
        <option value="open">Belum ditangani</option>
        <option value="resolved">Sudah ditindak</option>
        <option value="dismissed">Diabaikan</option>
      </select>
      <label class="sr-only" for="mod-filter-type">Jenis</label>
      <select
        id="mod-filter-type"
        :class="selectClass"
        :value="filters.target_type"
        @change="
          patch({
            target_type: ($event.target as HTMLSelectElement).value as ModerationTargetType | '',
          })
        "
      >
        <option value="">Semua jenis</option>
        <option v-for="(label, key) in TARGET_TYPE_LABELS" :key="key" :value="key">
          {{ label }}
        </option>
      </select>
      <label class="sr-only" for="mod-filter-reason">Alasan</label>
      <select
        id="mod-filter-reason"
        :class="selectClass"
        :value="filters.reason"
        @change="patch({ reason: ($event.target as HTMLSelectElement).value })"
      >
        <option value="">Semua alasan</option>
        <option v-for="(label, key) in REPORT_REASON_LABELS" :key="key" :value="key">
          {{ label }}
        </option>
      </select>
    </div>

    <p v-if="loading" class="text-sm text-gray-500">Memuat laporan...</p>
    <p
      v-else-if="!visibleItems.length"
      class="rounded-lg border border-dashed p-6 text-center text-sm text-gray-500"
    >
      <template v-if="filters.reason && hasMore">
        Belum ada di laporan yang sudah dimuat. Filter alasan hanya menyaring yang tampil di sini;
        klik "Muat lebih banyak" untuk mencari lagi.
      </template>
      <template v-else>Tidak ada laporan dengan filter ini.</template>
    </p>
    <p v-if="filters.reason && hasMore && visibleItems.length" class="text-xs text-gray-500">
      Filter alasan hanya menyaring laporan yang sudah dimuat.
    </p>

    <ul v-else class="space-y-2">
      <li v-for="item in visibleItems" :key="`${item.target_type}:${item.target_id}`">
        <button
          type="button"
          class="w-full rounded-xl border p-3 text-left hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900"
          :class="
            selectedKey === `${item.target_type}:${item.target_id}`
              ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
              : ''
          "
          @click="emit('select', item)"
        >
          <div class="flex items-center justify-between gap-2 text-xs text-gray-500">
            <span>{{ TARGET_TYPE_LABELS[item.target_type] }}</span>
            <span>{{ formatDate(item.latest_report_at) }}</span>
          </div>
          <p class="mt-1 line-clamp-2 text-sm font-medium text-gray-900 dark:text-gray-100">
            {{ item.target.excerpt || '(tanpa teks)' }}
          </p>
          <p class="mt-1 text-xs text-gray-600 dark:text-gray-300">
            <span v-if="item.target.author">{{ item.target.author.name }} · </span>
            <span class="font-semibold">{{ item.report_count }} laporan</span>
            <span v-if="item.target.photo_count"> · {{ item.target.photo_count }} foto</span>
          </p>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <span
              v-for="(count, reason) in item.reasons"
              :key="reason"
              class="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-200"
            >
              {{ reasonLabel(reason) }} {{ count }}
            </span>
            <span
              v-if="item.target.moderation_state !== 'visible'"
              class="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800"
            >
              {{
                MODERATION_STATE_LABELS[item.target.moderation_state] ??
                item.target.moderation_state
              }}
            </span>
          </div>
        </button>
      </li>
    </ul>

    <BaseButton v-if="hasMore" variant="outline" :disabled="loadingMore" @click="emit('load-more')">
      {{ loadingMore ? 'Memuat...' : 'Muat lebih banyak' }}
    </BaseButton>
  </div>
</template>
