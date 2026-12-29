<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  ArrowRight,
  CalendarClock,
  CalendarRange,
  History,
  List,
  Lock,
  RefreshCw,
  X,
} from 'lucide-vue-next'

import { useMyBatchContentQuery } from '../api/talent.queries'
import BatchScheduleGantt from '../components/BatchScheduleGantt.vue'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import type { BatchSchedule, BatchSchedulePhaseKind } from '../types'
import {
  formatDateShortWib,
  SCHEDULE_PHASE_OPTIONS,
  scheduleDisplayLabel,
  schedulePhaseMeta,
} from '../utils/format'

const router = useRouter()
const { selectedEntry, masterProfile, selectBatch } = useTalentBatchContext()

const batchId = computed(() => selectedEntry.value?.batch.id ?? '')
const batchContentQuery = useMyBatchContentQuery(() => batchId.value)
const schedules = computed(() => batchContentQuery.data.value?.schedules ?? [])

const isLocked = computed(() => Boolean(selectedEntry.value?.isProgramLocked))
const isReadOnlyHistory = computed(() => Boolean(selectedEntry.value?.isHistory))

const viewMode = ref<'gantt' | 'list'>('gantt')
const phaseFilter = ref<'all' | BatchSchedulePhaseKind>('all')
const inspectedSchedule = ref<BatchSchedule | null>(null)

const sortedSchedules = computed(() =>
  [...schedules.value].sort((a, b) => {
    const diff = new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
    return diff !== 0 ? diff : a.sort_order - b.sort_order
  }),
)

const filteredSchedules = computed(() => {
  if (phaseFilter.value === 'all') return sortedSchedules.value
  return sortedSchedules.value.filter((s) => s.phase_kind === phaseFilter.value)
})

function phaseStatus(item: BatchSchedule): { label: string; textClass: string } {
  const now = Date.now()
  const st = new Date(item.starts_at).getTime()
  const en = new Date(item.ends_at).getTime()
  if (now >= st && now <= en) {
    return { label: 'Berjalan', textClass: 'text-[#0D7A70] dark:text-teal-300' }
  }
  if (now > en) {
    return { label: 'Selesai', textClass: 'text-slate-500 dark:text-slate-400' }
  }
  return { label: 'Akan Datang', textClass: 'text-[#0284C7] dark:text-sky-300' }
}

function durationDays(item: BatchSchedule): number {
  const st = new Date(item.starts_at).getTime()
  const en = new Date(item.ends_at).getTime()
  return Math.max(1, Math.ceil((en - st) / 86_400_000))
}

const currentActivePhase = computed(() => {
  const now = Date.now()
  return (
    sortedSchedules.value.find((s) => {
      const st = new Date(s.starts_at).getTime()
      const en = new Date(s.ends_at).getTime()
      return now >= st && now <= en
    }) ??
    sortedSchedules.value[0] ??
    null
  )
})

function handleEnroll() {
  if (!selectedEntry.value) return
  selectBatch(selectedEntry.value.batch.id)
  if (masterProfile.value) {
    void router.push({ name: 'talent-reenroll', params: { batchId: selectedEntry.value.batch.id } })
  } else {
    void router.push({ name: 'talent-onboarding' })
  }
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-schedule-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0F1D32] dark:via-[#102238] dark:to-[#0D252C]"
    >
      <div class="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="min-w-0 space-y-2">
          <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
            {{ selectedEntry?.batch.title || 'Bootcamp Zero to Project' }}
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Jadwal &amp; Timeline Batch
          </h1>
          <p class="text-sm text-slate-600 dark:text-slate-300">
            Pantau rentang periode pendaftaran, fase pembelajaran 8 minggu, jadwal tugas, asesmen
            QA, dan pengumuman proyek internal.
          </p>
        </div>

        <div
          v-if="!isLocked && currentActivePhase"
          class="shrink-0 rounded-2xl border border-sky-200/70 bg-white/90 px-5 py-3.5 sm:max-w-sm dark:border-slate-700/80 dark:bg-slate-900/80"
        >
          <p class="text-xs font-semibold text-[#0D7A70] dark:text-teal-300">
            Fase Saat Ini · {{ phaseStatus(currentActivePhase).label }}
          </p>
          <p class="mt-0.5 text-sm font-bold text-slate-950 dark:text-white">
            {{ currentActivePhase.title }}
          </p>
          <p class="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {{ formatDateShortWib(currentActivePhase.starts_at) }} -
            {{ formatDateShortWib(currentActivePhase.ends_at) }} WIB
          </p>
        </div>
      </div>
    </section>

    <!-- LOCKED STATE -->
    <section
      v-if="isLocked && selectedEntry"
      class="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-950"
    >
      <Lock class="mx-auto size-7 text-slate-400" aria-hidden="true" />
      <h2 class="mt-3 text-base font-bold text-slate-950 dark:text-white">
        Daftar {{ selectedEntry.shortLabel }} untuk Membuka Jadwal &amp; Timeline
      </h2>
      <p class="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
        Jadwal sesi live dan timeline periode akan tampil setelah pendaftaran batch Anda aktif.
      </p>
      <button
        type="button"
        class="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white transition hover:bg-[#084260]"
        @click="handleEnroll"
      >
        <span>Daftar {{ selectedEntry.shortLabel }}</span>
        <ArrowRight class="size-4" aria-hidden="true" />
      </button>
    </section>

    <template v-else>
      <div
        v-if="isReadOnlyHistory && selectedEntry"
        class="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
      >
        <History class="size-4 shrink-0" aria-hidden="true" />
        <span>Menampilkan arsip timeline {{ selectedEntry.shortLabel }} dalam mode baca-saja.</span>
      </div>

      <!-- TOOLBAR: PHASE FILTERS + GANTT / AGENDA SWITCHER -->
      <section
        class="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950"
      >
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="min-h-9 rounded-xl border px-3.5 text-xs font-semibold transition"
            :class="
              phaseFilter === 'all'
                ? 'border-[#0A5378] bg-[#0A5378] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            "
            @click="phaseFilter = 'all'"
          >
            Semua ({{ schedules.length }})
          </button>
          <button
            v-for="opt in SCHEDULE_PHASE_OPTIONS"
            :key="opt.kind"
            type="button"
            class="min-h-9 rounded-xl border px-3 text-xs font-semibold transition"
            :class="
              phaseFilter === opt.kind
                ? 'border-[#0A5378] bg-[#0A5378] text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            "
            @click="phaseFilter = opt.kind"
          >
            {{ opt.shortLabel }}
          </button>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <div
            class="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900"
            role="tablist"
            aria-label="Mode tampilan jadwal"
          >
            <button
              type="button"
              role="tab"
              :aria-selected="viewMode === 'gantt'"
              data-testid="talent-schedule-gantt-tab"
              class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition"
              :class="
                viewMode === 'gantt'
                  ? 'bg-white text-[#0A5378] shadow-2xs dark:bg-slate-800 dark:text-sky-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              "
              @click="viewMode = 'gantt'"
            >
              <CalendarRange class="size-3.5" aria-hidden="true" />
              <span>Timeline Gantt</span>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="viewMode === 'list'"
              data-testid="talent-schedule-list-tab"
              class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition"
              :class="
                viewMode === 'list'
                  ? 'bg-white text-[#0A5378] shadow-2xs dark:bg-slate-800 dark:text-sky-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              "
              @click="viewMode = 'list'"
            >
              <List class="size-3.5" aria-hidden="true" />
              <span>Daftar Agenda</span>
            </button>
          </div>

          <button
            type="button"
            aria-label="Muat ulang jadwal"
            class="inline-flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            @click="batchContentQuery.refetch()"
          >
            <RefreshCw
              class="size-4"
              :class="{ 'animate-spin': batchContentQuery.isFetching.value }"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>

      <!-- LOADING -->
      <div
        v-if="batchContentQuery.isPending.value"
        class="h-80 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-900"
      />

      <!-- GANTT TIMELINE VIEW (100% WIDE) -->
      <template v-else-if="viewMode === 'gantt'">
        <BatchScheduleGantt
          :schedules="filteredSchedules"
          :editable="false"
          @inspect="(item) => (inspectedSchedule = item)"
        />

        <!-- INLINE PHASE DETAIL BAR WHEN USER CLICKS A GANTT BAR -->
        <section
          v-if="inspectedSchedule"
          data-testid="schedule-inline-detail"
          class="rounded-2xl border border-sky-200/80 bg-[#F0F9FF]/70 p-5 dark:border-sky-900/60 dark:bg-sky-950/30"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="space-y-1">
              <p class="text-xs font-semibold text-[#0A5378] dark:text-sky-300">
                {{ scheduleDisplayLabel(inspectedSchedule, false) }} ·
                {{ phaseStatus(inspectedSchedule).label }} ·
                <span class="tabular-nums">{{ durationDays(inspectedSchedule) }} hari</span>
              </p>
              <h2 class="text-base font-bold text-slate-950 dark:text-white">
                {{ inspectedSchedule.title }}
              </h2>
              <p class="text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
                {{ formatDateShortWib(inspectedSchedule.starts_at) }} -
                {{ formatDateShortWib(inspectedSchedule.ends_at) }} WIB
              </p>
              <p
                v-if="inspectedSchedule.description"
                class="pt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-200"
              >
                {{ inspectedSchedule.description }}
              </p>
            </div>
            <button
              type="button"
              aria-label="Tutup detail fase"
              class="grid size-9 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-white/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              @click="inspectedSchedule = null"
            >
              <X class="size-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </template>

      <!-- AGENDA LIST VIEW -->
      <section
        v-else
        data-testid="talent-schedule-agenda-list"
        class="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950"
      >
        <div
          v-if="filteredSchedules.length === 0"
          class="p-10 text-center text-sm text-slate-500 dark:text-slate-400"
        >
          Tidak ada fase jadwal yang sesuai filter saat ini.
        </div>
        <article
          v-for="item in filteredSchedules"
          :key="item.id"
          class="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
        >
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span
                class="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100"
              >
                <span
                  class="size-2 rounded-full"
                  :class="schedulePhaseMeta(item.phase_kind).dotClass"
                  aria-hidden="true"
                />
                {{ scheduleDisplayLabel(item, false) }}
              </span>
              <span class="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span class="font-semibold" :class="phaseStatus(item).textClass">
                {{ phaseStatus(item).label }}
              </span>
              <span class="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span class="text-slate-500 tabular-nums dark:text-slate-400">
                {{ durationDays(item) }} hari
              </span>
            </div>
            <h2 class="text-base font-bold text-slate-950 dark:text-white">
              {{ item.title }}
            </h2>
            <p
              v-if="item.description"
              class="text-sm leading-relaxed text-slate-600 dark:text-slate-300"
            >
              {{ item.description }}
            </p>
          </div>

          <div class="shrink-0 text-left sm:text-right">
            <p
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200"
            >
              <CalendarClock class="size-3.5 text-[#0284C7]" aria-hidden="true" />
              <span
                >{{ formatDateShortWib(item.starts_at) }} -
                {{ formatDateShortWib(item.ends_at) }}</span
              >
            </p>
            <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Waktu Indonesia Barat (WIB)
            </p>
          </div>
        </article>
      </section>

      <!-- CONNECTED ACTION BAR TO PRESENSI -->
      <section
        class="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950"
      >
        <div>
          <h2 class="text-sm font-bold text-slate-950 dark:text-white">
            Butuh konfirmasi kehadiran sesi live atau pengajuan izin?
          </h2>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Rekap check-in sesi live, progres modul mingguan, dan formulir izin tersedia di halaman
            Presensi.
          </p>
        </div>
        <RouterLink
          :to="{ name: 'talent-attendance' }"
          class="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260]"
        >
          <span>Buka Halaman Presensi</span>
          <ArrowRight class="size-3.5" aria-hidden="true" />
        </RouterLink>
      </section>
    </template>
  </div>
</template>
