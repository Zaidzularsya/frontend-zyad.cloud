<script setup lang="ts">
import { Clock, Eye, Pencil, Trash2 } from 'lucide-vue-next'

import BaseCard from '@/components/ui/BaseCard.vue'
import type { Deal } from '@/features/crm/deals/api/deals.api'
import {
  daysInCurrentStage,
  dealStatusLabel,
  formatDaysInStage,
  formatDealCurrency,
  ownerInitials,
  resolveStageTheme,
} from '@/features/crm/deals/utils/pipeline-ux'
import type { PipelineStage } from '@/features/crm/pipelines/api/pipelines.api'

const props = defineProps<{
  deals: Deal[]
  stages: PipelineStage[]
  companyNames: Record<string, string>
  ownerNames: Record<string, string>
  selectedIds: Set<string>
}>()

const emit = defineEmits<{
  toggleSelect: [id: string]
  openDetail: [deal: Deal]
  edit: [deal: Deal]
  moveStage: [deal: Deal, stageId: string]
  closeWon: [deal: Deal]
  closeLost: [deal: Deal]
  delete: [deal: Deal]
}>()

function stageById(stageId: string): { stage?: PipelineStage; index: number } {
  const index = props.stages.findIndex((s) => s.id === stageId)
  return { stage: props.stages[index], index: index >= 0 ? index : 0 }
}

function statusBadgeClass(status: Deal['status']) {
  if (status === 'won') {
    return 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
  }
  if (status === 'lost') {
    return 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-200'
  }
  return 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-200'
}
</script>

<template>
  <div>
    <!-- Mobile stacked cards (< md) -->
    <div class="space-y-3 md:hidden">
      <BaseCard v-for="deal in deals" :key="deal.id" class="!p-4">
        <div class="flex items-start justify-between gap-2">
          <div class="flex min-w-0 items-start gap-2.5">
            <input
              type="checkbox"
              class="mt-1 size-4 shrink-0 rounded border-gray-300 accent-brand-500"
              :aria-label="`Pilih peluang ${deal.title}`"
              :checked="selectedIds.has(deal.id)"
              @change="emit('toggleSelect', deal.id)"
            />
            <div class="min-w-0">
              <button
                type="button"
                class="text-left font-semibold text-gray-900 hover:text-brand-600 hover:underline dark:text-white"
                @click="emit('openDetail', deal)"
              >
                {{ deal.title }}
              </button>
              <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                {{
                  (deal.company_id && companyNames[deal.company_id]) || 'Perusahaan belum dipilih'
                }}
              </p>
            </div>
          </div>
          <span
            class="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold"
            :class="statusBadgeClass(deal.status)"
          >
            {{ dealStatusLabel(deal.status) }}
          </span>
        </div>

        <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span class="text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100">
            {{ formatDealCurrency(Number(deal.value), deal.currency) }}
          </span>
          <span
            v-if="stageById(deal.stage_id).stage"
            class="rounded-md border px-2 py-0.5 font-medium"
            :class="
              resolveStageTheme(stageById(deal.stage_id).stage!, stageById(deal.stage_id).index)
                .badgeClass
            "
          >
            {{ stageById(deal.stage_id).stage?.name }}
            ({{ stageById(deal.stage_id).stage?.probability || '0' }}%)
          </span>
        </div>

        <p
          v-if="deal.description"
          class="mt-2 line-clamp-2 text-xs text-gray-600 dark:text-gray-300"
        >
          Langkah berikut: {{ deal.description }}
        </p>

        <div
          class="mt-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400"
        >
          <span>{{
            (deal.owner_user_id && ownerNames[deal.owner_user_id]) || 'Belum ditugaskan'
          }}</span>
          <span class="inline-flex items-center gap-1 tabular-nums">
            <Clock class="size-3.5" aria-hidden="true" />
            {{ formatDaysInStage(daysInCurrentStage(deal)) }}
          </span>
        </div>

        <div
          class="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3 dark:border-gray-800"
        >
          <button
            type="button"
            class="min-h-10 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
            @click="emit('openDetail', deal)"
          >
            Detail
          </button>
          <button
            type="button"
            class="min-h-10 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
            @click="emit('edit', deal)"
          >
            Ubah
          </button>
          <button
            type="button"
            class="ml-auto min-h-10 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-900/60 dark:text-red-300 dark:hover:bg-red-950/40"
            @click="emit('delete', deal)"
          >
            Hapus
          </button>
        </div>
      </BaseCard>
    </div>

    <!-- Desktop table (>= md) -->
    <BaseCard class="hidden overflow-hidden !p-0 md:block">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead
            class="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-600 dark:border-gray-800 dark:bg-gray-900/80 dark:text-gray-300"
          >
            <tr>
              <th scope="col" class="w-10 px-4 py-3">
                <span class="sr-only">Pilih</span>
              </th>
              <th scope="col" class="px-4 py-3">Peluang Penjualan (Deal)</th>
              <th scope="col" class="px-4 py-3">Tahap (Stage)</th>
              <th scope="col" class="px-4 py-3">Nilai &amp; Probabilitas</th>
              <th scope="col" class="px-4 py-3">Langkah Berikutnya</th>
              <th scope="col" class="px-4 py-3">Penanggung Jawab</th>
              <th scope="col" class="px-4 py-3">Lama di Tahap</th>
              <th scope="col" class="px-4 py-3">Status</th>
              <th scope="col" class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr
              v-for="deal in deals"
              :key="deal.id"
              class="transition-colors hover:bg-gray-50/80 dark:hover:bg-gray-900/50"
            >
              <td class="px-4 py-3">
                <input
                  type="checkbox"
                  class="size-4 rounded border-gray-300 accent-brand-500"
                  :aria-label="`Pilih peluang ${deal.title}`"
                  :checked="selectedIds.has(deal.id)"
                  @change="emit('toggleSelect', deal.id)"
                />
              </td>
              <td class="max-w-[220px] px-4 py-3">
                <button
                  type="button"
                  class="block truncate text-left font-semibold text-gray-900 outline-none hover:text-brand-600 hover:underline focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-white dark:hover:text-brand-400"
                  @click="emit('openDetail', deal)"
                >
                  {{ deal.title }}
                </button>
                <p class="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
                  {{ (deal.company_id && companyNames[deal.company_id]) || 'Tanpa perusahaan' }}
                </p>
              </td>
              <td class="px-4 py-3">
                <select
                  v-if="deal.status === 'open'"
                  :aria-label="`Ubah tahap untuk ${deal.title}`"
                  class="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                  :value="deal.stage_id"
                  @change="emit('moveStage', deal, ($event.target as HTMLSelectElement).value)"
                >
                  <option v-for="s in stages" :key="s.id" :value="s.id">{{ s.name }}</option>
                </select>
                <span
                  v-else-if="stageById(deal.stage_id).stage"
                  class="inline-flex rounded-md border px-2 py-0.5 text-xs font-medium"
                  :class="
                    resolveStageTheme(
                      stageById(deal.stage_id).stage!,
                      stageById(deal.stage_id).index,
                    ).badgeClass
                  "
                >
                  {{ stageById(deal.stage_id).stage?.name }}
                </span>
              </td>
              <td class="whitespace-nowrap px-4 py-3">
                <p class="font-semibold tabular-nums text-gray-900 dark:text-gray-100">
                  {{ formatDealCurrency(Number(deal.value), deal.currency) }}
                </p>
                <p class="text-xs tabular-nums text-gray-500 dark:text-gray-400">
                  Peluang {{ stageById(deal.stage_id).stage?.probability || '0' }}%
                </p>
              </td>
              <td class="max-w-[220px] px-4 py-3">
                <p class="line-clamp-2 text-xs text-gray-600 dark:text-gray-300">
                  {{ deal.description?.trim() || 'Belum dicatat' }}
                </p>
              </td>
              <td class="whitespace-nowrap px-4 py-3">
                <div class="flex items-center gap-2">
                  <span
                    class="grid size-7 shrink-0 place-items-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300"
                    aria-hidden="true"
                  >
                    {{
                      ownerInitials(deal.owner_user_id ? ownerNames[deal.owner_user_id] : undefined)
                    }}
                  </span>
                  <span class="text-xs text-gray-700 dark:text-gray-300">
                    {{
                      (deal.owner_user_id && ownerNames[deal.owner_user_id]) || 'Belum ditugaskan'
                    }}
                  </span>
                </div>
              </td>
              <td
                class="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-gray-600 dark:text-gray-300"
              >
                {{ formatDaysInStage(daysInCurrentStage(deal)) }}
              </td>
              <td class="whitespace-nowrap px-4 py-3">
                <span
                  class="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  :class="statusBadgeClass(deal.status)"
                >
                  {{ dealStatusLabel(deal.status) }}
                </span>
              </td>
              <td class="whitespace-nowrap px-4 py-3 text-right">
                <div class="inline-flex items-center gap-1">
                  <button
                    type="button"
                    :aria-label="`Lihat detail ${deal.title}`"
                    title="Lihat detail"
                    class="inline-flex size-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
                    @click="emit('openDetail', deal)"
                  >
                    <Eye class="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    :aria-label="`Ubah peluang ${deal.title}`"
                    title="Ubah peluang"
                    class="inline-flex size-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
                    @click="emit('edit', deal)"
                  >
                    <Pencil class="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    :aria-label="`Hapus peluang ${deal.title}`"
                    title="Hapus peluang"
                    class="inline-flex size-8 items-center justify-center rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-600 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-gray-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    @click="emit('delete', deal)"
                  >
                    <Trash2 class="size-4" aria-hidden="true" />
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </BaseCard>
  </div>
</template>
