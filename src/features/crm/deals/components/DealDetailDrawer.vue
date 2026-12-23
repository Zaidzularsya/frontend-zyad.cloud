<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Pencil,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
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
  deal: Deal | null
  stages: PipelineStage[]
  companyName?: string
  ownerName?: string
  detailRouteName: string
}>()

const emit = defineEmits<{
  close: []
  edit: [deal: Deal]
  moveStage: [deal: Deal, stageId: string]
  closeWon: [deal: Deal]
  closeLost: [deal: Deal]
  delete: [deal: Deal]
}>()

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}

watch(
  () => Boolean(props.deal),
  (isOpen) => {
    if (isOpen) document.addEventListener('keydown', onKeydown)
    else document.removeEventListener('keydown', onKeydown)
  },
  { immediate: true },
)

onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))

const currentStageIndex = computed(() =>
  props.deal ? props.stages.findIndex((s) => s.id === props.deal!.stage_id) : -1,
)
const currentStage = computed(() =>
  currentStageIndex.value >= 0 ? props.stages[currentStageIndex.value] : undefined,
)
const currentTheme = computed(() =>
  currentStage.value ? resolveStageTheme(currentStage.value, currentStageIndex.value) : null,
)
</script>

<template>
  <Teleport to="body">
    <div v-if="deal" class="fixed inset-0 z-50 flex justify-end">
      <div
        class="absolute inset-0 bg-gray-900/40 backdrop-blur-[1px]"
        aria-hidden="true"
        @click="emit('close')"
      />

      <aside
        role="dialog"
        aria-modal="true"
        :aria-label="`Detail peluang ${deal.title}`"
        class="relative flex h-full w-full max-w-lg flex-col border-l border-gray-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-950"
      >
        <div
          class="flex items-start justify-between gap-3 border-b border-gray-200 p-5 dark:border-gray-800"
        >
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                :class="
                  deal.status === 'won'
                    ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : deal.status === 'lost'
                      ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-200'
                      : 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-200'
                "
              >
                {{ dealStatusLabel(deal.status) }}
              </span>
              <span
                v-if="currentStage && currentTheme"
                class="rounded-md border px-2 py-0.5 text-xs font-medium"
                :class="currentTheme.badgeClass"
              >
                {{ currentStage.name }} ({{ currentStage.probability || '0' }}%)
              </span>
            </div>
            <h2 class="mt-2 text-lg font-bold text-gray-900 dark:text-white">
              {{ deal.title }}
            </h2>
          </div>

          <button
            type="button"
            aria-label="Tutup panel detail peluang"
            class="grid size-10 shrink-0 place-items-center rounded-lg text-gray-500 outline-none hover:bg-gray-100 hover:text-gray-800 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
            @click="emit('close')"
          >
            <X class="size-5" aria-hidden="true" />
          </button>
        </div>

        <div class="flex-1 space-y-5 overflow-y-auto p-5">
          <!-- Nilai & Lama di tahap -->
          <div class="grid grid-cols-2 gap-3">
            <div
              class="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-900/60"
            >
              <p class="text-xs text-gray-500 dark:text-gray-400">Estimasi Nilai Peluang</p>
              <p class="mt-1 text-lg font-bold tabular-nums text-gray-900 dark:text-white">
                {{ formatDealCurrency(Number(deal.value), deal.currency) }}
              </p>
            </div>
            <div
              class="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-900/60"
            >
              <p class="text-xs text-gray-500 dark:text-gray-400">Lama di Tahap Ini</p>
              <p
                class="mt-1 flex items-center gap-1.5 text-lg font-bold tabular-nums text-gray-900 dark:text-white"
              >
                <Clock class="size-4 text-gray-400" aria-hidden="true" />
                {{ formatDaysInStage(daysInCurrentStage(deal)) }}
              </p>
            </div>
          </div>

          <!-- Pindah tahap cepat -->
          <div v-if="deal.status === 'open'" class="space-y-2">
            <label
              for="drawer-stage-select"
              class="block text-xs font-semibold text-gray-700 dark:text-gray-300"
            >
              Perbarui Tahap (Stage)
            </label>
            <select
              id="drawer-stage-select"
              :value="deal.stage_id"
              class="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-medium text-gray-800 outline-none focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              @change="emit('moveStage', deal, ($event.target as HTMLSelectElement).value)"
            >
              <option v-for="s in stages" :key="s.id" :value="s.id">
                {{ s.name }} (Peluang {{ s.probability || '0' }}%)
              </option>
            </select>
            <p v-if="currentTheme" class="text-xs text-gray-500 dark:text-gray-400">
              {{ currentTheme.shortMeaning }}
            </p>
          </div>

          <!-- Info utama -->
          <dl
            class="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800"
          >
            <div class="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <dt class="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                <Building2 class="size-4" aria-hidden="true" />
                Perusahaan
              </dt>
              <dd class="font-medium text-gray-900 dark:text-gray-100">
                {{ companyName || 'Belum dipilih' }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <dt class="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                <span
                  class="grid size-5 place-items-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300"
                  aria-hidden="true"
                >
                  {{ ownerInitials(ownerName) }}
                </span>
                Penanggung Jawab
              </dt>
              <dd class="font-medium text-gray-900 dark:text-gray-100">
                {{ ownerName || 'Belum ditugaskan' }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <dt class="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                <UserCheck class="size-4" aria-hidden="true" />
                Pengambil Keputusan
              </dt>
              <dd class="font-medium text-gray-900 dark:text-gray-100">
                {{ deal.decision_maker || 'Belum dicatat' }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <dt class="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                <Calendar class="size-4" aria-hidden="true" />
                Target Tutup
              </dt>
              <dd class="font-medium tabular-nums text-gray-900 dark:text-gray-100">
                {{ deal.expected_close_date || 'Belum ditentukan' }}
              </dd>
            </div>
          </dl>

          <!-- Langkah Berikutnya & Catatan -->
          <div class="space-y-1.5">
            <h3
              class="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
            >
              Catatan &amp; Langkah Berikutnya
            </h3>
            <div
              class="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 text-sm leading-relaxed text-gray-700 dark:border-gray-800 dark:bg-gray-900/60 dark:text-gray-200"
            >
              {{
                deal.description?.trim() ||
                'Belum ada catatan tindak lanjut. Klik Ubah untuk menambah rencana follow-up.'
              }}
            </div>
          </div>

          <div
            v-if="deal.status === 'lost' && deal.lost_reason"
            class="rounded-xl border border-red-200 bg-red-50/70 p-3.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
          >
            <p class="text-xs font-semibold uppercase tracking-wide">Alasan Kalah</p>
            <p class="mt-1">{{ deal.lost_reason }}</p>
          </div>

          <RouterLink
            :to="{ name: detailRouteName, params: { id: deal.id } }"
            class="flex min-h-11 items-center justify-between rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-brand-700 outline-none transition-colors hover:bg-brand-50/60 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-800 dark:text-brand-300 dark:hover:bg-brand-950/30"
          >
            <span>Buka halaman lengkap (Quotation &amp; Sales Order)</span>
            <ExternalLink class="size-4 shrink-0" aria-hidden="true" />
          </RouterLink>
        </div>

        <div
          class="flex flex-wrap items-center gap-2 border-t border-gray-200 bg-gray-50/80 p-4 dark:border-gray-800 dark:bg-gray-900/80"
        >
          <BaseButton variant="outline" @click="emit('edit', deal)">
            <Pencil class="size-4" aria-hidden="true" />
            Ubah
          </BaseButton>
          <BaseButton v-if="deal.status === 'open'" @click="emit('closeWon', deal)">
            <CheckCircle2 class="size-4" aria-hidden="true" />
            Tandai Menang
          </BaseButton>
          <BaseButton
            v-if="deal.status === 'open'"
            variant="secondary"
            @click="emit('closeLost', deal)"
          >
            <XCircle class="size-4" aria-hidden="true" />
            Tandai Kalah
          </BaseButton>
          <BaseButton variant="danger" class="ml-auto" @click="emit('delete', deal)">
            <Trash2 class="size-4" aria-hidden="true" />
            Hapus
          </BaseButton>
        </div>
      </aside>
    </div>
  </Teleport>
</template>
