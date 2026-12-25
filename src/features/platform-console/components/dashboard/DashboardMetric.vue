<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import BaseButton from '@/components/ui/BaseButton.vue'
import DummyDataBadge from '../DummyDataBadge.vue'

defineProps<{
  label: string
  value: string | null
  context?: string
  to?: RouteLocationRaw
  status: 'loading' | 'error' | 'ready'
  money?: boolean
  samplePendingId?: string
}>()
defineEmits<{ retry: [] }>()

const linkClass =
  'rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-900'
</script>

<template>
  <div class="min-w-0 rounded-2xl border bg-white p-5 shadow-sm dark:bg-gray-900">
    <div v-if="status === 'loading'" class="space-y-3" aria-busy="true">
      <div class="h-4 w-24 animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
      <div class="h-8 w-16 animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
      <div class="h-3 w-32 animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
    </div>

    <div v-else-if="status === 'error'" class="space-y-3" role="alert">
      <p class="text-sm text-gray-600 dark:text-gray-300">Gagal memuat {{ label }}.</p>
      <BaseButton variant="secondary" @click="$emit('retry')">Coba lagi</BaseButton>
    </div>

    <template v-else>
      <div class="flex flex-wrap items-center gap-2">
        <p class="text-sm text-gray-500 dark:text-gray-400">
          <RouterLink v-if="to && $slots.default" :to="to" :aria-label="label" :class="linkClass">{{
            label
          }}</RouterLink>
          <template v-else>{{ label }}</template>
        </p>
        <DummyDataBadge v-if="samplePendingId" :pending-id="samplePendingId" />
      </div>
      <div v-if="$slots.default" class="mt-2"><slot /></div>
      <p
        v-else
        class="mt-1 text-2xl font-semibold text-gray-900 tabular-nums dark:text-gray-100"
        :class="{ 'break-words': money }"
      >
        <RouterLink
          v-if="to && value !== null"
          :to="to"
          :aria-label="`${label}: ${value}`"
          :class="linkClass"
          >{{ value }}</RouterLink
        >
        <template v-else>{{ value }}</template>
      </p>
      <p v-if="context" class="mt-1 text-xs text-gray-500 dark:text-gray-400">{{ context }}</p>
    </template>
  </div>
</template>
