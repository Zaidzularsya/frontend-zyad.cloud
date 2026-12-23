<script setup lang="ts">
import { computed } from 'vue'

export type PipelineIllustrationVariant =
  | 'empty-deals'
  | 'empty-filter'
  | 'empty-pipeline'
  | 'error'

const props = defineProps<{
  variant: PipelineIllustrationVariant
}>()

const altText = computed(() => {
  if (props.variant === 'empty-deals') {
    return 'Ilustrasi papan alur penjualan kosong yang siap diisi peluang baru'
  }
  if (props.variant === 'empty-filter') {
    return 'Ilustrasi kaca pembesar di atas papan pencarian tanpa hasil yang cocok'
  }
  if (props.variant === 'empty-pipeline') {
    return 'Ilustrasi tahapan alur penjualan yang belum dibuat'
  }
  return 'Ilustrasi gangguan koneksi saat memuat data alur penjualan'
})
</script>

<template>
  <div class="mx-auto flex items-center justify-center" role="img" :aria-label="altText">
    <!-- Empty Deals: 3 mini Kanban columns with rising cards -->
    <svg
      v-if="variant === 'empty-deals'"
      width="160"
      height="104"
      viewBox="0 0 160 104"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="8"
        y="12"
        width="42"
        height="80"
        rx="10"
        class="fill-slate-100 stroke-slate-300 dark:fill-gray-800/80 dark:stroke-gray-700"
        stroke-width="1.5"
      />
      <rect
        x="15"
        y="20"
        width="24"
        height="5"
        rx="2.5"
        class="fill-slate-400 dark:fill-gray-500"
      />
      <rect
        x="15"
        y="32"
        width="28"
        height="18"
        rx="5"
        class="fill-white stroke-slate-200 dark:fill-gray-900 dark:stroke-gray-700"
      />
      <rect x="19" y="37" width="16" height="3" rx="1.5" class="fill-brand-400" />
      <rect
        x="19"
        y="43"
        width="11"
        height="3"
        rx="1.5"
        class="fill-slate-200 dark:fill-gray-700"
      />

      <rect
        x="59"
        y="12"
        width="42"
        height="80"
        rx="10"
        class="fill-brand-50/70 stroke-brand-300 dark:fill-brand-950/30 dark:stroke-brand-800"
        stroke-width="1.5"
      />
      <rect x="66" y="20" width="26" height="5" rx="2.5" class="fill-brand-500" />
      <rect
        x="66"
        y="32"
        width="28"
        height="18"
        rx="5"
        class="fill-white stroke-brand-200 dark:fill-gray-900 dark:stroke-brand-800"
      />
      <rect x="70" y="37" width="18" height="3" rx="1.5" class="fill-brand-500" />
      <rect
        x="70"
        y="43"
        width="12"
        height="3"
        rx="1.5"
        class="fill-brand-200 dark:fill-brand-800"
      />
      <rect
        x="66"
        y="56"
        width="28"
        height="18"
        rx="5"
        class="fill-white/70 stroke-brand-300 dark:fill-gray-900/50 dark:stroke-brand-700"
        stroke-dasharray="3 2"
      />

      <rect
        x="110"
        y="12"
        width="42"
        height="80"
        rx="10"
        class="fill-emerald-50/80 stroke-emerald-300 dark:fill-emerald-950/30 dark:stroke-emerald-800"
        stroke-width="1.5"
      />
      <rect x="117" y="20" width="22" height="5" rx="2.5" class="fill-emerald-500" />
      <circle cx="131" cy="54" r="12" class="fill-emerald-100 dark:fill-emerald-900/60" />
      <path
        d="M126 54l3.5 3.5L136 51"
        class="stroke-emerald-600 dark:stroke-emerald-400"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>

    <!-- Empty Filter: magnifying glass over muted cards -->
    <svg
      v-else-if="variant === 'empty-filter'"
      width="144"
      height="96"
      viewBox="0 0 144 96"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="16"
        y="16"
        width="84"
        height="58"
        rx="12"
        class="fill-gray-50 stroke-gray-200 dark:fill-gray-900 dark:stroke-gray-700"
        stroke-width="1.5"
      />
      <rect x="28" y="29" width="44" height="6" rx="3" class="fill-gray-200 dark:fill-gray-700" />
      <rect x="28" y="42" width="32" height="5" rx="2.5" class="fill-gray-200 dark:fill-gray-800" />
      <rect x="28" y="54" width="52" height="5" rx="2.5" class="fill-gray-200 dark:fill-gray-800" />
      <circle
        cx="96"
        cy="50"
        r="20"
        class="fill-white stroke-brand-500 dark:fill-gray-950 dark:stroke-brand-400"
        stroke-width="2.5"
      />
      <path
        d="M111 65l13 13"
        class="stroke-brand-500 dark:stroke-brand-400"
        stroke-width="3"
        stroke-linecap="round"
      />
      <path
        d="M90 50h12"
        class="stroke-gray-400 dark:stroke-gray-500"
        stroke-width="2"
        stroke-linecap="round"
      />
    </svg>

    <!-- Empty Pipeline: disconnected steps waiting to be set up -->
    <svg
      v-else-if="variant === 'empty-pipeline'"
      width="160"
      height="96"
      viewBox="0 0 160 96"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="10"
        y="28"
        width="36"
        height="40"
        rx="10"
        class="fill-slate-100 stroke-slate-300 dark:fill-gray-800 dark:stroke-gray-700"
        stroke-width="1.5"
      />
      <path
        d="M48 48h12"
        class="stroke-brand-400"
        stroke-width="2"
        stroke-dasharray="3 3"
        stroke-linecap="round"
      />
      <rect
        x="62"
        y="28"
        width="36"
        height="40"
        rx="10"
        class="fill-brand-50 stroke-brand-300 dark:fill-brand-950/40 dark:stroke-brand-700"
        stroke-width="1.5"
      />
      <path
        d="M100 48h12"
        class="stroke-emerald-400"
        stroke-width="2"
        stroke-dasharray="3 3"
        stroke-linecap="round"
      />
      <rect
        x="114"
        y="28"
        width="36"
        height="40"
        rx="10"
        class="fill-emerald-50 stroke-emerald-300 dark:fill-emerald-950/40 dark:stroke-emerald-800"
        stroke-width="1.5"
      />
      <circle cx="28" cy="48" r="5" class="fill-slate-400" />
      <circle cx="80" cy="48" r="5" class="fill-brand-500" />
      <circle cx="132" cy="48" r="5" class="fill-emerald-500" />
    </svg>

    <!-- Error state: warning card -->
    <svg v-else width="136" height="96" viewBox="0 0 136 96" fill="none" aria-hidden="true">
      <rect
        x="16"
        y="16"
        width="104"
        height="64"
        rx="14"
        class="fill-red-50 stroke-red-200 dark:fill-red-950/40 dark:stroke-red-900"
        stroke-width="1.5"
      />
      <circle cx="68" cy="44" r="14" class="fill-red-100 dark:fill-red-900/60" />
      <path
        d="M68 38v7"
        class="stroke-red-600 dark:stroke-red-400"
        stroke-width="2.5"
        stroke-linecap="round"
      />
      <circle cx="68" cy="50" r="1.5" class="fill-red-600 dark:fill-red-400" />
      <rect x="44" y="65" width="48" height="4" rx="2" class="fill-red-200 dark:fill-red-900" />
    </svg>
  </div>
</template>
