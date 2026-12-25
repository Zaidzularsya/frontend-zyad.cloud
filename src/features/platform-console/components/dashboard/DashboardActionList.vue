<script setup lang="ts" generic="TKey extends string = string">
import type { RouteLocationRaw } from 'vue-router'
import BaseButton from '@/components/ui/BaseButton.vue'
import DummyDataBadge from '../DummyDataBadge.vue'

export interface ActionListItem<K extends string = string> {
  key: K
  text: string
  actionLabel: string
  destination: string
  status: 'loading' | 'error' | 'ready'
  severity?: 'critical' | 'warning'
  sample?: string
}

defineProps<{
  items: ActionListItem<TKey>[]
  allClear: boolean
  links: Partial<Record<TKey, RouteLocationRaw>>
}>()
defineEmits<{ retry: [key: TKey] }>()
</script>

<template>
  <p v-if="allClear" class="text-sm text-gray-600 dark:text-gray-300">
    Tidak ada yang perlu ditindaklanjuti. Semua antrean bersih.
  </p>
  <ul v-else aria-label="Perlu tindakan" class="divide-y dark:divide-gray-800">
    <li v-for="item in items" :key="item.key" class="py-3">
      <div v-if="item.status === 'loading'" class="space-y-2" aria-busy="true">
        <div class="h-4 w-56 max-w-full animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
        <div class="h-3 w-32 animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
      </div>
      <div
        v-else-if="item.status === 'error'"
        class="flex flex-wrap items-center justify-between gap-3"
        role="alert"
      >
        <p class="text-sm text-gray-600 dark:text-gray-300">Gagal memuat {{ item.text }}.</p>
        <BaseButton variant="secondary" @click="$emit('retry', item.key)">Coba lagi</BaseButton>
      </div>
      <div v-else class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex min-w-0 items-start gap-3">
          <span
            class="mt-1.5 size-2 shrink-0 rounded-full"
            :class="
              item.severity === 'critical'
                ? 'bg-red-600 dark:bg-red-400'
                : 'bg-amber-500 dark:bg-amber-400'
            "
            aria-hidden="true"
          />
          <div class="min-w-0">
            <p class="flex flex-wrap items-center gap-2 text-sm text-gray-900 dark:text-gray-100">
              {{ item.text }}
              <DummyDataBadge v-if="item.sample" :pending-id="item.sample" />
            </p>
            <p class="text-xs text-gray-500 dark:text-gray-400">{{ item.destination }}</p>
          </div>
        </div>
        <RouterLink
          v-if="links[item.key]"
          :to="links[item.key]!"
          class="inline-flex min-h-11 items-center justify-center rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 outline-none hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800 dark:focus-visible:ring-offset-gray-900 sm:min-h-0"
          >{{ item.actionLabel }}</RouterLink
        >
      </div>
    </li>
  </ul>
</template>
