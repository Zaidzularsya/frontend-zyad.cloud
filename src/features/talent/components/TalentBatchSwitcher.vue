<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowRight,
  CalendarRange,
  Check,
  ChevronDown,
  History,
  Lock,
  Sparkles,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'

import { useTalentBatchContext, type TalentBatchEntry } from '../composables/useTalentBatchContext'

const router = useRouter()
const toast = useToast()
const { entries, openOrActiveEntries, historyEntries, selectedEntry, masterProfile, selectBatch } =
  useTalentBatchContext()

const open = ref(false)
const rootRef = ref<HTMLElement | null>(null)

const badgeToneClasses: Record<TalentBatchEntry['badgeTone'], string> = {
  teal: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800',
  sky: 'bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800',
  amber:
    'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
  rose: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800',
  slate:
    'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-700',
}

const triggerLabel = computed(() => selectedEntry.value?.shortLabel || 'Pilih Batch')
const triggerBadge = computed(() => selectedEntry.value?.badgeLabel || 'Bootcamp')
const triggerTone = computed(() =>
  selectedEntry.value ? badgeToneClasses[selectedEntry.value.badgeTone] : badgeToneClasses.slate,
)

function handleSelectRow(entry: TalentBatchEntry) {
  selectBatch(entry.batch.id)
  open.value = false
  toast.success(`Menampilkan periode ${entry.shortLabel} (${entry.badgeLabel}).`)
}

function handleViewHistory(entry: TalentBatchEntry) {
  selectBatch(entry.batch.id)
  open.value = false
  void router.push({ name: 'talent-history' })
}

function handleStartEnroll(entry: TalentBatchEntry) {
  selectBatch(entry.batch.id)
  open.value = false
  if (masterProfile.value) {
    void router.push({ name: 'talent-reenroll', params: { batchId: entry.batch.id } })
  } else {
    void router.push({ name: 'talent-onboarding' })
  }
}

function onClickOutside(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Node)) return
  if (rootRef.value?.contains(target)) return
  open.value = false
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    open.value = false
  }
}

onMounted(() => {
  document.addEventListener('click', onClickOutside)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onClickOutside)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="rootRef" class="relative">
    <button
      type="button"
      data-testid="talent-batch-switcher"
      class="inline-flex min-h-10 max-w-[220px] items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-left text-xs font-semibold text-gray-800 shadow-2xs transition hover:border-[#0369A1]/50 hover:bg-sky-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0369A1] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 sm:max-w-[320px] sm:px-3.5"
      :aria-expanded="open"
      aria-haspopup="menu"
      @click.stop="open = !open"
    >
      <CalendarRange class="size-4 shrink-0 text-[#0369A1] dark:text-sky-400" aria-hidden="true" />
      <span class="min-w-0 flex-1 truncate font-bold text-gray-900 dark:text-white">
        {{ triggerLabel }}
      </span>
      <span
        class="hidden shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold sm:inline-flex"
        :class="triggerTone"
      >
        {{ triggerBadge }}
      </span>
      <ChevronDown
        class="size-4 shrink-0 text-gray-400 transition-transform"
        :class="open ? 'rotate-180' : ''"
        aria-hidden="true"
      />
    </button>

    <div
      v-if="open"
      role="menu"
      aria-label="Daftar periode batch bootcamp"
      class="fixed inset-x-4 top-20 z-50 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl dark:border-gray-800 dark:bg-gray-950 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[400px]"
    >
      <div
        class="flex items-center justify-between border-b border-gray-100 bg-gray-50/80 px-4 py-3 dark:border-gray-800 dark:bg-gray-900/70"
      >
        <div>
          <p
            class="text-xs font-extrabold uppercase tracking-wider text-gray-700 dark:text-gray-200"
          >
            Periode Batch Bootcamp
          </p>
          <p class="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
            Pilih periode aktif, daftar batch baru, atau lihat riwayat evaluasi.
          </p>
        </div>
      </div>

      <div v-if="entries.length === 0" class="px-4 py-6 text-center text-xs text-gray-500">
        Belum ada periode batch yang tersedia saat ini.
      </div>

      <div v-else class="max-h-[70vh] overflow-y-auto p-2.5">
        <!-- Open / Active Batches -->
        <div v-if="openOrActiveEntries.length > 0" class="space-y-1.5">
          <p
            class="px-2 pt-1 text-[11px] font-bold uppercase tracking-wider text-[#0369A1] dark:text-sky-300"
          >
            Periode Berjalan &amp; Dibuka
          </p>
          <div
            v-for="entry in openOrActiveEntries"
            :key="entry.batch.id"
            class="rounded-xl border p-3 transition"
            :class="
              selectedEntry?.batch.id === entry.batch.id
                ? 'border-[#0369A1]/40 bg-sky-50/60 dark:border-sky-500/40 dark:bg-sky-950/30'
                : 'border-gray-200 bg-white hover:border-gray-300 dark:border-gray-800 dark:bg-gray-950'
            "
          >
            <div class="flex items-start justify-between gap-2">
              <button
                type="button"
                class="min-w-0 flex-1 text-left outline-none"
                @click="handleSelectRow(entry)"
              >
                <div class="flex items-center gap-1.5">
                  <span class="truncate text-sm font-bold text-gray-900 dark:text-white">
                    {{ entry.batch.title }}
                  </span>
                  <Check
                    v-if="selectedEntry?.batch.id === entry.batch.id"
                    class="size-4 shrink-0 text-[#0369A1] dark:text-sky-300"
                    aria-hidden="true"
                  />
                </div>
                <div class="mt-1.5 flex flex-wrap items-center gap-2">
                  <span
                    class="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold"
                    :class="badgeToneClasses[entry.badgeTone]"
                  >
                    <Lock v-if="entry.isProgramLocked" class="size-3" aria-hidden="true" />
                    {{ entry.badgeLabel }}
                  </span>
                  <span class="text-[11px] text-gray-500 dark:text-gray-400">
                    Kuota {{ entry.batch.capacity }} kursi
                  </span>
                </div>
              </button>
            </div>

            <div v-if="entry.canEnroll" class="mt-3 flex items-center justify-between gap-2">
              <span class="text-[11px] text-gray-600 dark:text-gray-400">
                {{
                  masterProfile
                    ? 'Profil master dipakai ulang tanpa daftar ulang.'
                    : 'Buka pendaftaran untuk mulai onboarding.'
                }}
              </span>
              <button
                type="button"
                data-testid="batch-switcher-enroll-btn"
                class="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#0369A1] px-3 text-xs font-bold text-white shadow-2xs transition hover:bg-[#075985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0369A1]"
                @click="handleStartEnroll(entry)"
              >
                <Sparkles class="size-3.5" aria-hidden="true" />
                <span>Daftar {{ entry.shortLabel }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Divider between Active/Open and History -->
        <div
          v-if="openOrActiveEntries.length > 0 && historyEntries.length > 0"
          class="my-3 border-t border-gray-100 dark:border-gray-800"
        />

        <!-- History Batches (Read-only) -->
        <div v-if="historyEntries.length > 0" class="space-y-1.5">
          <p
            class="flex items-center gap-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400"
          >
            <History class="size-3.5" aria-hidden="true" />
            Riwayat Batch (Read-Only)
          </p>
          <div
            v-for="entry in historyEntries"
            :key="entry.batch.id"
            class="rounded-xl border p-3 transition"
            :class="
              selectedEntry?.batch.id === entry.batch.id
                ? 'border-gray-400 bg-gray-50 dark:border-gray-600 dark:bg-gray-900'
                : 'border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-950 dark:hover:bg-gray-900/60'
            "
          >
            <div class="flex items-start justify-between gap-2">
              <button
                type="button"
                class="min-w-0 flex-1 text-left outline-none"
                @click="handleSelectRow(entry)"
              >
                <p class="truncate text-sm font-bold text-gray-800 dark:text-gray-100">
                  {{ entry.batch.title }}
                </p>
                <span
                  class="mt-1.5 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold"
                  :class="badgeToneClasses[entry.badgeTone]"
                >
                  {{ entry.badgeLabel }}
                </span>
              </button>
              <button
                type="button"
                class="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                @click="handleViewHistory(entry)"
              >
                <span>Lihat Evaluasi</span>
                <ArrowRight class="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
