<script setup lang="ts">
import { computed } from 'vue'
import { CalendarRange, Edit3, Trash2 } from 'lucide-vue-next'

import type { BatchSchedule } from '../types'
import {
  formatDateShortWib,
  SCHEDULE_PHASE_OPTIONS,
  scheduleDisplayLabel,
  schedulePhaseMeta,
} from '../utils/format'

const props = withDefaults(
  defineProps<{
    schedules: BatchSchedule[]
    editable?: boolean
  }>(),
  {
    editable: false,
  },
)

const emit = defineEmits<{
  select: [item: BatchSchedule]
  inspect: [item: BatchSchedule]
  delete: [item: BatchSchedule]
}>()

const DAY_MS = 86_400_000

const monthFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  month: 'short',
  year: 'numeric',
})

const shortMonthFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  month: 'short',
})

const shortDateFormatter = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
})

const sortedSchedules = computed(() =>
  [...props.schedules].sort((a, b) => {
    const startDiff = new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
    if (startDiff !== 0) return startDiff
    return a.sort_order - b.sort_order
  }),
)

const timelineBounds = computed(() => {
  if (sortedSchedules.value.length === 0) {
    const now = Date.now()
    return {
      minMs: now,
      maxMs: now + 30 * DAY_MS,
      rawMinMs: now,
      rawMaxMs: now + 30 * DAY_MS,
      totalMs: 30 * DAY_MS,
    }
  }
  let rawMin = Infinity
  let rawMax = -Infinity
  for (const s of sortedSchedules.value) {
    const st = new Date(s.starts_at).getTime()
    const en = new Date(s.ends_at).getTime()
    if (Number.isFinite(st) && st < rawMin) rawMin = st
    if (Number.isFinite(en) && en > rawMax) rawMax = en
  }
  if (!Number.isFinite(rawMin) || !Number.isFinite(rawMax)) {
    const now = Date.now()
    rawMin = now
    rawMax = now + 30 * DAY_MS
  }
  const pad = 2 * DAY_MS
  const minMs = rawMin - pad
  const maxMs = Math.max(rawMax + pad, minMs + DAY_MS)
  return {
    minMs,
    maxMs,
    rawMinMs: rawMin,
    rawMaxMs: rawMax,
    totalMs: Math.max(maxMs - minMs, DAY_MS),
  }
})

const monthSegments = computed(() => {
  const { minMs, maxMs, totalMs } = timelineBounds.value
  const segments: {
    key: string
    label: string
    shortLabel: string
    leftPct: number
    widthPct: number
  }[] = []
  let cursor = new Date(minMs)
  cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), 1))

  while (cursor.getTime() < maxMs) {
    const nextMonth = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1))
    const segStart = Math.max(cursor.getTime(), minMs)
    const segEnd = Math.min(nextMonth.getTime(), maxMs)
    if (segEnd > segStart) {
      const leftPct = ((segStart - minMs) / totalMs) * 100
      const widthPct = ((segEnd - segStart) / totalMs) * 100
      const sampleDate = new Date(segStart + 12 * 3_600_000)
      segments.push({
        key: `${cursor.getUTCFullYear()}-${cursor.getUTCMonth()}`,
        label: monthFormatter.format(sampleDate),
        shortLabel: shortMonthFormatter.format(sampleDate),
        leftPct,
        widthPct,
      })
    }
    cursor = nextMonth
  }
  return segments
})

const axisTicks = computed(() => {
  const { minMs, totalMs } = timelineBounds.value
  const tickCount = 6
  const out: { key: number; label: string; leftPct: number }[] = []
  for (let i = 0; i <= tickCount; i += 1) {
    const ratio = i / tickCount
    const ts = minMs + totalMs * ratio
    out.push({
      key: i,
      label: shortDateFormatter.format(new Date(ts)),
      leftPct: ratio * 100,
    })
  }
  return out
})

const todayPct = computed<number | null>(() => {
  const now = Date.now()
  const { minMs, maxMs, totalMs } = timelineBounds.value
  if (now < minMs || now > maxMs) return null
  return ((now - minMs) / totalMs) * 100
})

const clampedTodayPct = computed<number | null>(() => {
  if (todayPct.value === null) return null
  return Math.max(4.5, Math.min(95.5, todayPct.value))
})

// Hide any horizontal date tick within 9.5% of the "Hari Ini" pill so labels never collide.
const visibleAxisTicks = computed(() => {
  const marker = clampedTodayPct.value
  if (marker === null) return axisTicks.value
  return axisTicks.value.filter((tick) => Math.abs(tick.leftPct - marker) >= 9.5)
})

function scheduleStatus(item: BatchSchedule): { label: string; className: string } {
  const now = Date.now()
  const start = new Date(item.starts_at).getTime()
  const end = new Date(item.ends_at).getTime()
  if (now >= start && now <= end) {
    return {
      label: 'Berjalan',
      className:
        'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
    }
  }
  if (now > end) {
    return {
      label: 'Selesai',
      className:
        'bg-slate-100 text-slate-600 border-slate-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700',
    }
  }
  return {
    label: 'Akan Datang',
    className:
      'bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800',
  }
}

const rows = computed(() => {
  const { minMs, totalMs } = timelineBounds.value
  return sortedSchedules.value.map((item) => {
    const start = new Date(item.starts_at).getTime()
    const end = new Date(item.ends_at).getTime()
    const rawLeft = ((start - minMs) / totalMs) * 100
    const rawWidth = (Math.max(end - start, DAY_MS) / totalMs) * 100
    const leftPct = Math.max(0, Math.min(rawLeft, 98))
    const widthPct = Math.max(2.2, Math.min(rawWidth, 100 - leftPct))
    const days = Math.max(1, Math.ceil((end - start) / DAY_MS))
    const meta = schedulePhaseMeta(item.phase_kind)
    const status = scheduleStatus(item)
    return {
      item,
      leftPct,
      widthPct,
      days,
      meta,
      status,
      rangeLabel: `${formatDateShortWib(item.starts_at)} - ${formatDateShortWib(item.ends_at)}`,
    }
  })
})

const spanSummary = computed(() => {
  if (sortedSchedules.value.length === 0) return ''
  return `${formatDateShortWib(new Date(timelineBounds.value.rawMinMs).toISOString())} - ${formatDateShortWib(new Date(timelineBounds.value.rawMaxMs).toISOString())}`
})

function handleRowClick(item: BatchSchedule) {
  if (props.editable) {
    emit('select', item)
  } else {
    emit('inspect', item)
  }
}
</script>

<template>
  <div
    data-testid="batch-schedule-gantt"
    class="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-gray-900"
  >
    <!-- Header & Color Legend -->
    <div
      class="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-800"
    >
      <div>
        <h3 class="text-sm font-extrabold text-gray-950 dark:text-white">
          Bagan Gantt Timeline Batch
        </h3>
        <p v-if="spanSummary" class="mt-0.5 text-xs text-gray-500 tabular-nums dark:text-gray-400">
          Rentang waktu: {{ spanSummary }} (WIB)
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-semibold">
        <span
          v-for="opt in SCHEDULE_PHASE_OPTIONS"
          :key="opt.kind"
          class="inline-flex items-center gap-1.5 text-gray-700 dark:text-gray-300"
        >
          <span class="size-2.5 rounded-sm" :class="opt.dotClass" aria-hidden="true" />
          {{ opt.shortLabel }}
        </span>
        <span
          v-if="todayPct !== null"
          class="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300"
        >
          <span class="h-3 w-0.5 rounded-full bg-rose-500" aria-hidden="true" />
          Hari Ini
        </span>
      </div>
    </div>

    <!-- Empty State -->
    <div v-if="rows.length === 0" class="p-10 text-center text-sm text-gray-500 dark:text-gray-400">
      <CalendarRange class="mx-auto size-8 text-gray-400" aria-hidden="true" />
      <p class="mt-2 font-bold text-gray-800 dark:text-gray-200">
        Belum ada jadwal untuk ditampilkan pada Bagan Gantt
      </p>
      <p class="mt-1 text-xs">
        Tambahkan periode pendaftaran, pembelajaran, tugas, asesmen, atau pengumuman untuk melihat
        visualisasi timeline.
      </p>
    </div>

    <!-- Desktop / Tablet True Gantt Chart -->
    <div v-else class="hidden overflow-x-auto md:block">
      <div class="min-w-[680px]">
        <!-- Axis Header (taller 72px unclipped header) -->
        <div
          class="flex border-b border-gray-200 bg-gray-50/90 dark:border-gray-800 dark:bg-gray-950/70"
        >
          <div
            class="flex w-72 shrink-0 items-center border-r border-gray-200 px-4 py-3 text-xs font-bold leading-snug text-gray-700 dark:border-gray-800 dark:text-gray-200"
          >
            Tahap &amp; Periode
          </div>
          <div class="relative flex-1">
            <!-- Month Row (36px) -->
            <div class="relative h-9 border-b border-gray-200/80 dark:border-gray-800">
              <div
                v-for="seg in monthSegments"
                :key="seg.key"
                :title="seg.label"
                class="absolute top-0 flex h-full items-center overflow-hidden border-r border-gray-200/80 px-2.5 text-xs font-bold leading-none text-gray-700 dark:border-gray-800 dark:text-gray-200"
                :style="{ left: `${seg.leftPct}%`, width: `${seg.widthPct}%` }"
              >
                <span v-if="seg.widthPct >= 11.5" class="truncate">{{ seg.label }}</span>
                <span v-else-if="seg.widthPct >= 7.5" class="truncate">{{ seg.shortLabel }}</span>
              </div>
            </div>
            <!-- Date Tick + Unclipped Today Pill Row (36px, anti-collision < 9.5%) -->
            <div class="relative h-9 bg-white/70 dark:bg-gray-900/40">
              <span
                v-for="tick in visibleAxisTicks"
                :key="tick.key"
                class="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[11px] font-medium leading-none text-gray-500 tabular-nums dark:text-gray-400"
                :class="
                  tick.key === 0
                    ? 'translate-x-1.5'
                    : tick.key === axisTicks.length - 1
                      ? '-translate-x-full -ml-1.5'
                      : ''
                "
                :style="{ left: `${tick.leftPct}%` }"
              >
                {{ tick.label }}
              </span>

              <!-- Today Marker Stem inside Header -->
              <div
                v-if="todayPct !== null"
                class="pointer-events-none absolute top-1/2 bottom-0 z-10 w-0.5 bg-rose-500"
                :style="{ left: `${todayPct}%` }"
                aria-hidden="true"
              />
              <!-- Unclipped Today Pill inside Header Row 2 -->
              <span
                v-if="clampedTodayPct !== null"
                data-testid="gantt-today-badge"
                class="pointer-events-none absolute top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-bold leading-tight text-white shadow-xs"
                :style="{ left: `${clampedTodayPct}%` }"
              >
                Hari Ini
              </span>
            </div>
          </div>
        </div>

        <!-- Gantt Rows -->
        <div class="relative divide-y divide-gray-100 dark:divide-gray-800/80">
          <div
            v-for="row in rows"
            :key="row.item.id"
            class="flex items-stretch transition-colors hover:bg-gray-50/70 dark:hover:bg-gray-800/30"
          >
            <!-- Left Label Column -->
            <div class="w-72 shrink-0 border-r border-gray-200 px-4 py-3 dark:border-gray-800">
              <div class="flex items-start justify-between gap-2">
                <div class="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span
                    class="max-w-full truncate rounded border px-1.5 py-0.5 text-[10px] font-bold"
                    :class="row.meta.badgeClass"
                  >
                    {{ scheduleDisplayLabel(row.item, true) }}
                  </span>
                  <span
                    v-if="!row.item.is_published"
                    class="rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-bold text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                  >
                    Draf
                  </span>
                </div>
                <div v-if="editable" class="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    :aria-label="`Ubah ${row.item.title}`"
                    title="Ubah jadwal"
                    class="grid size-7 place-items-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-[#0369A1] dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-sky-300"
                    @click="emit('select', row.item)"
                  >
                    <Edit3 class="size-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    :aria-label="`Hapus ${row.item.title}`"
                    title="Hapus jadwal"
                    class="grid size-7 place-items-center rounded-lg text-gray-500 transition-colors hover:bg-red-50 hover:text-red-700 dark:text-gray-400 dark:hover:bg-red-950/50 dark:hover:text-red-300"
                    @click="emit('delete', row.item)"
                  >
                    <Trash2 class="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <p
                class="mt-1 line-clamp-2 text-xs font-bold leading-snug text-gray-900 dark:text-gray-100"
              >
                {{ row.item.title }}
              </p>
              <p class="mt-0.5 text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
                {{ row.rangeLabel }}
              </p>
            </div>

            <!-- Right Timeline Track -->
            <div class="relative flex-1 min-h-14">
              <!-- Subtle Vertical Gridlines -->
              <div
                v-for="tick in axisTicks"
                :key="`grid-${row.item.id}-${tick.key}`"
                class="pointer-events-none absolute inset-y-0 border-l border-dashed border-gray-200/80 dark:border-gray-800"
                :style="{ left: `${tick.leftPct}%` }"
                aria-hidden="true"
              />

              <!-- Today Marker Line -->
              <div
                v-if="todayPct !== null"
                class="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-rose-500/80"
                :style="{ left: `${todayPct}%` }"
                aria-hidden="true"
              />

              <!-- Bar -->
              <button
                v-if="editable"
                type="button"
                :title="`${row.item.title} (${row.rangeLabel}, ${row.days} hari) - Klik untuk ubah`"
                class="absolute top-1/2 z-10 flex h-8 -translate-y-1/2 min-w-[20px] items-center justify-between gap-2 overflow-hidden rounded-lg px-2.5 text-left text-[11px] font-bold shadow-xs transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
                :class="[row.meta.barClass, !row.item.is_published ? 'opacity-65' : '']"
                :style="{ left: `${row.leftPct}%`, width: `${row.widthPct}%` }"
                @click="handleRowClick(row.item)"
              >
                <span v-if="row.widthPct >= 10" class="truncate">{{ row.days }} hari</span>
                <span
                  v-if="row.widthPct >= 20"
                  class="truncate text-[10px] font-semibold opacity-90"
                >
                  {{ row.status.label }}
                </span>
              </button>
              <button
                v-else
                type="button"
                :title="`${row.item.title} (${row.rangeLabel}, ${row.days} hari) - Klik untuk detail`"
                class="absolute top-1/2 z-10 flex h-8 -translate-y-1/2 min-w-[20px] items-center justify-between gap-2 overflow-hidden rounded-lg px-2.5 text-left text-[11px] font-bold shadow-xs transition-all hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
                :class="[row.meta.barClass, !row.item.is_published ? 'opacity-65' : '']"
                :style="{ left: `${row.leftPct}%`, width: `${row.widthPct}%` }"
                @click="handleRowClick(row.item)"
              >
                <span v-if="row.widthPct >= 10" class="truncate">{{ row.days }} hari</span>
                <span
                  v-if="row.widthPct >= 20"
                  class="truncate text-[10px] font-semibold opacity-90"
                >
                  {{ row.status.label }}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Mobile Reflow View (Stacked Mini-Track Cards, zero horizontal overflow) -->
    <div v-if="rows.length > 0" class="divide-y divide-gray-100 md:hidden dark:divide-gray-800">
      <div
        v-for="row in rows"
        :key="`mob-${row.item.id}`"
        class="space-y-2 p-4"
        :class="editable ? 'cursor-pointer active:bg-gray-50 dark:active:bg-gray-800/40' : ''"
        @click="handleRowClick(row.item)"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span
            class="rounded border px-2 py-0.5 text-[11px] font-bold"
            :class="row.meta.badgeClass"
          >
            {{ scheduleDisplayLabel(row.item, true) }}
          </span>
          <span
            class="rounded-full border px-2 py-0.5 text-[10px] font-bold"
            :class="row.status.className"
          >
            {{ row.status.label }}
          </span>
        </div>

        <p class="text-sm font-bold leading-snug text-gray-900 dark:text-white">
          {{ row.item.title }}
        </p>

        <p class="text-xs text-gray-500 tabular-nums dark:text-gray-400">
          {{ row.rangeLabel }} ({{ row.days }} hari)
        </p>

        <div
          class="relative h-2.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"
        >
          <div
            class="absolute inset-y-0 rounded-full"
            :class="row.meta.barClass"
            :style="{ left: `${row.leftPct}%`, width: `${row.widthPct}%` }"
          />
          <div
            v-if="todayPct !== null"
            class="absolute inset-y-0 w-0.5 bg-rose-500"
            :style="{ left: `${todayPct}%` }"
            aria-hidden="true"
          />
        </div>
      </div>
    </div>
  </div>
</template>
