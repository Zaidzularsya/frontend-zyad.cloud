<script setup lang="ts">
import { computed } from 'vue'
import { Building2, Clock, GripVertical, Pencil, Trash2 } from 'lucide-vue-next'

import type { Deal } from '@/features/crm/deals/api/deals.api'
import {
  daysInCurrentStage,
  dealStatusLabel,
  formatDaysInStage,
  formatDealCurrency,
  ownerInitials,
} from '@/features/crm/deals/utils/pipeline-ux'
import type { PipelineStage } from '@/features/crm/pipelines/api/pipelines.api'

const props = defineProps<{
  deal: Deal
  stages: PipelineStage[]
  stage?: PipelineStage
  companyName?: string
  ownerName?: string
  selected: boolean
  isDragging?: boolean
}>()

const emit = defineEmits<{
  toggleSelect: [id: string]
  openDetail: [deal: Deal]
  edit: [deal: Deal]
  moveStage: [deal: Deal, stageId: string]
  closeWon: [deal: Deal]
  closeLost: [deal: Deal]
  delete: [deal: Deal]
  dragStart: [deal: Deal, event: DragEvent]
  dragEnd: []
}>()

const days = computed(() => daysInCurrentStage(props.deal))
const probabilityLabel = computed(() => `${props.stage?.probability || '0'}%`)
const nextStepText = computed(() => {
  const desc = props.deal.description?.trim()
  if (desc) return desc
  if (props.deal.status === 'won') return 'Peluang sudah berhasil dimenangkan.'
  if (props.deal.status === 'lost') {
    return props.deal.lost_reason
      ? `Alasan: ${props.deal.lost_reason}`
      : 'Peluang ditutup sebagai kalah.'
  }
  return 'Belum ada catatan langkah berikutnya.'
})

const statusToneClass = computed(() => {
  if (props.deal.status === 'won') {
    return 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
  }
  if (props.deal.status === 'lost') {
    return 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-200'
  }
  return 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-200'
})
</script>

<template>
  <article
    :draggable="deal.status === 'open'"
    class="group rounded-xl border bg-white p-3.5 text-sm shadow-xs transition-all dark:bg-gray-950"
    :class="[
      selected
        ? 'border-brand-400 bg-brand-50/30 ring-1 ring-brand-400/40 dark:border-brand-700'
        : 'border-gray-200/90 hover:border-gray-300 dark:border-gray-800 dark:hover:border-gray-700',
      isDragging ? 'opacity-50 ring-2 ring-brand-500' : '',
      deal.status === 'open' ? 'cursor-grab active:cursor-grabbing' : '',
    ]"
    @dragstart="emit('dragStart', deal, $event)"
    @dragend="emit('dragEnd')"
  >
    <div class="flex items-start gap-2">
      <input
        type="checkbox"
        class="mt-1 size-4 shrink-0 rounded border-gray-300 accent-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500"
        :aria-label="`Pilih peluang ${deal.title}`"
        :checked="selected"
        @change="emit('toggleSelect', deal.id)"
      />
      <div class="min-w-0 flex-1">
        <div class="flex items-start justify-between gap-2">
          <button
            type="button"
            class="min-w-0 flex-1 truncate text-left font-semibold text-gray-900 outline-none hover:text-brand-600 hover:underline focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-white dark:hover:text-brand-400"
            @click="emit('openDetail', deal)"
          >
            {{ deal.title }}
          </button>
          <GripVertical
            v-if="deal.status === 'open'"
            class="mt-0.5 size-4 shrink-0 text-gray-300 transition-colors group-hover:text-gray-500 dark:text-gray-600 dark:group-hover:text-gray-400"
            aria-hidden="true"
          />
        </div>

        <p
          v-if="companyName"
          class="mt-1 flex items-center gap-1.5 truncate text-xs text-gray-600 dark:text-gray-400"
        >
          <Building2 class="size-3.5 shrink-0 text-gray-400" aria-hidden="true" />
          <span class="truncate">{{ companyName }}</span>
        </p>

        <div class="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p class="text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100">
            {{ formatDealCurrency(Number(deal.value), deal.currency) }}
          </p>
          <div class="flex items-center gap-1.5">
            <span
              class="rounded-md bg-gray-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-gray-700 dark:bg-gray-800 dark:text-gray-300"
              :title="`Perkiraan peluang berhasil di tahap ini: ${probabilityLabel}`"
            >
              {{ probabilityLabel }}
            </span>
            <span
              v-if="deal.status !== 'open'"
              class="rounded-md px-1.5 py-0.5 text-[11px] font-semibold"
              :class="statusToneClass"
            >
              {{ dealStatusLabel(deal.status) }}
            </span>
          </div>
        </div>

        <p
          class="mt-2 line-clamp-2 rounded-lg bg-gray-50 px-2.5 py-1.5 text-xs text-gray-600 dark:bg-gray-900 dark:text-gray-300"
        >
          <span class="font-medium text-gray-700 dark:text-gray-200">Langkah berikut:</span>
          {{ nextStepText }}
        </p>

        <div
          class="mt-2.5 flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400"
        >
          <span class="flex min-w-0 items-center gap-1.5">
            <span
              class="grid size-6 shrink-0 place-items-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300"
              aria-hidden="true"
            >
              {{ ownerInitials(ownerName) }}
            </span>
            <span class="truncate">{{ ownerName || 'Belum ditugaskan' }}</span>
          </span>
          <span
            class="inline-flex shrink-0 items-center gap-1 tabular-nums"
            title="Lama di tahap ini"
          >
            <Clock class="size-3.5 text-gray-400" aria-hidden="true" />
            {{ formatDaysInStage(days) }}
          </span>
        </div>
      </div>
    </div>

    <div
      class="mt-3 flex flex-wrap items-center gap-1.5 border-t border-gray-100 pt-2.5 dark:border-gray-800"
    >
      <select
        v-if="deal.status === 'open'"
        :aria-label="`Ubah tahap untuk ${deal.title}`"
        class="max-w-[128px] truncate rounded-md border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
        :value="deal.stage_id"
        @change="emit('moveStage', deal, ($event.target as HTMLSelectElement).value)"
      >
        <option v-for="s in stages" :key="s.id" :value="s.id">{{ s.name }}</option>
      </select>

      <button
        v-if="deal.status === 'open'"
        type="button"
        class="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800 outline-none transition-colors hover:bg-emerald-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
        @click="emit('closeWon', deal)"
      >
        Menang
      </button>
      <button
        v-if="deal.status === 'open'"
        type="button"
        class="rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 outline-none transition-colors hover:bg-red-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
        @click="emit('closeLost', deal)"
      >
        Kalah
      </button>

      <div class="ml-auto flex items-center gap-1">
        <button
          type="button"
          :aria-label="`Ubah peluang ${deal.title}`"
          title="Ubah peluang"
          class="inline-flex size-7 items-center justify-center rounded-md text-gray-500 outline-none transition-colors hover:bg-gray-100 hover:text-gray-800 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
          @click="emit('edit', deal)"
        >
          <Pencil class="size-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          :aria-label="`Hapus peluang ${deal.title}`"
          title="Hapus peluang"
          class="inline-flex size-7 items-center justify-center rounded-md text-gray-500 outline-none transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-gray-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
          @click="emit('delete', deal)"
        >
          <Trash2 class="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  </article>
</template>
