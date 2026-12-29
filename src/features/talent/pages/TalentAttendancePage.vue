<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  History,
  Info,
  Lock,
  PlayCircle,
  Radio,
  Send,
  UserRound,
  X,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'
import { useAuthStore } from '@/stores/auth.store'

import { useMyBatchContentQuery } from '../api/talent.queries'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import {
  type AttendanceStoreState,
  type LeaveRequestCategory,
  type LiveSessionItem,
  buildBatchLiveSessions,
  computeAttendancePercent,
  readAttendanceState,
  readCompletedMaterialIds,
  writeAttendanceState,
  writeCompletedMaterialIds,
} from '../utils/talent-local-state'

type AttendanceTab = 'live' | 'modules' | 'leave'

const router = useRouter()
const auth = useAuthStore()
const toast = useToast()
const { selectedEntry, masterProfile, selectBatch } = useTalentBatchContext()

const batchId = computed(() => selectedEntry.value?.batch.id ?? '')
const batchContentQuery = useMyBatchContentQuery(() => batchId.value)

const materials = computed(() => batchContentQuery.data.value?.materials ?? [])
const schedules = computed(() => batchContentQuery.data.value?.schedules ?? [])

const isLocked = computed(() => Boolean(selectedEntry.value?.isProgramLocked))
const isReadOnlyHistory = computed(() => Boolean(selectedEntry.value?.isHistory))
const isPendingVerification = computed(() => selectedEntry.value?.mode === 'pending')

const activeTab = ref<AttendanceTab>('live')
const drawerSession = ref<LiveSessionItem | null>(null)

// Attendance reactive local store
const attendanceStore = ref<AttendanceStoreState>({ checkIns: {}, leaveRequests: [] })
const completedMaterialIds = ref<Set<string>>(new Set())

watch(
  [() => auth.user?.id, batchId],
  ([uid, bid]) => {
    attendanceStore.value = readAttendanceState(uid, bid)
    completedMaterialIds.value = readCompletedMaterialIds(uid, bid)
  },
  { immediate: true },
)

const sessions = computed(() =>
  buildBatchLiveSessions(schedules.value, attendanceStore.value, isReadOnlyHistory.value),
)

const attendanceStats = computed(() => computeAttendancePercent(sessions.value))
const openSession = computed(() => sessions.value.find((s) => s.status === 'terbuka') ?? null)

const validCompletedModules = computed(() => {
  const valid = new Set(materials.value.map((m) => m.id))
  let n = 0
  for (const id of completedMaterialIds.value) {
    if (valid.has(id)) n += 1
  }
  return n
})

const modulePercent = computed(() =>
  materials.value.length > 0
    ? Math.round((validCompletedModules.value / materials.value.length) * 100)
    : 0,
)

const pendingLeaveCount = computed(
  () => attendanceStore.value.leaveRequests.filter((r) => r.status === 'Menunggu Review').length,
)

// Group modules by week for Tab 2
const moduleWeekGroups = computed(() => {
  const map = new Map<string, typeof materials.value>()
  const order: string[] = []
  for (const mat of materials.value) {
    const wk = mat.week_label.trim() || 'Modul Umum'
    if (!map.has(wk)) {
      order.push(wk)
      map.set(wk, [])
    }
    map.get(wk)?.push(mat)
  }
  return order.map((week) => {
    const items = map.get(week) ?? []
    const done = items.filter((m) => completedMaterialIds.value.has(m.id)).length
    return { week, items, done }
  })
})

function handleCheckIn(session: LiveSessionItem) {
  if (isReadOnlyHistory.value) return
  const nowStr = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())
  const updated: AttendanceStoreState = {
    ...attendanceStore.value,
    checkIns: {
      ...attendanceStore.value.checkIns,
      [session.id]: {
        checkedInAt: `${nowStr.replace(':', '.')} WIB`,
        method: 'Check-In Portal',
      },
    },
  }
  attendanceStore.value = updated
  writeAttendanceState(auth.user?.id, batchId.value, updated)
  if (drawerSession.value?.id === session.id) {
    drawerSession.value =
      buildBatchLiveSessions(schedules.value, updated, isReadOnlyHistory.value).find(
        (s) => s.id === session.id,
      ) ?? null
  }
  toast.success(
    `Kehadiran ${session.sessionNumber} berhasil dikonfirmasi (${nowStr.replace(':', '.')} WIB).`,
  )
}

function toggleModuleDone(materialId: string, title: string) {
  if (isReadOnlyHistory.value) return
  const next = new Set(completedMaterialIds.value)
  if (next.has(materialId)) {
    next.delete(materialId)
    toast.success(`Progres "${title}" dibatalkan.`)
  } else {
    next.add(materialId)
    toast.success(`"${title}" ditandai selesai.`)
  }
  completedMaterialIds.value = next
  writeCompletedMaterialIds(auth.user?.id, batchId.value, next)
}

const LEAVE_CATEGORIES: readonly LeaveRequestCategory[] = ['Sakit', 'Izin', 'Kendala Teknis']

// Tab 3: Leave Request Form
const leaveForm = reactive({
  sessionId: 'sess-03',
  category: 'Izin' as LeaveRequestCategory,
  reason: '',
  attachmentName: '',
})
const leaveError = ref('')

function openLeaveFormFor(sessionId?: string) {
  if (sessionId) leaveForm.sessionId = sessionId
  activeTab.value = 'leave'
}

function handleFileSelect(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  leaveForm.attachmentName = file ? file.name : ''
}

function submitLeaveRequest() {
  if (isReadOnlyHistory.value) return
  leaveError.value = ''
  if (!leaveForm.sessionId) {
    leaveError.value = 'Pilih sesi live yang dimaksud.'
    return
  }
  if (leaveForm.reason.trim().length < 10) {
    leaveError.value = 'Jelaskan alasan pengajuan izin minimal 10 karakter.'
    return
  }
  const targetSession = sessions.value.find((s) => s.id === leaveForm.sessionId)
  const newItem = {
    id: `lr-${Date.now()}`,
    sessionId: leaveForm.sessionId,
    sessionLabel: targetSession
      ? `${targetSession.sessionNumber}: ${targetSession.topic}`
      : leaveForm.sessionId,
    category: leaveForm.category,
    reason: leaveForm.reason.trim(),
    attachmentName: leaveForm.attachmentName,
    status: 'Menunggu Review' as const,
    createdAt: new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date()),
  }

  const updated: AttendanceStoreState = {
    ...attendanceStore.value,
    leaveRequests: [newItem, ...attendanceStore.value.leaveRequests],
  }
  attendanceStore.value = updated
  writeAttendanceState(auth.user?.id, batchId.value, updated)
  leaveForm.reason = ''
  leaveForm.attachmentName = ''
  toast.success('Pengajuan izin berhasil dikirim dan menunggu review mentor.')
}

function exportAttendanceCsv() {
  const headers = ['Sesi', 'Topik', 'Tanggal', 'Mentor', 'Metode', 'Waktu Check-In', 'Status']
  const rows = sessions.value.map((s) => [
    s.sessionNumber,
    `"${s.topic.replace(/"/g, '""')}"`,
    `"${s.dateLabel}"`,
    `"${s.mentorName}"`,
    `"${s.method}"`,
    s.checkedInAt || '-',
    sessionStatusMeta(s.status).label,
  ])
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `presensi-${selectedEntry.value?.batch.slug || 'batch'}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
  toast.success('Rekap presensi berhasil diekspor ke CSV.')
}

function sessionStatusMeta(status: LiveSessionItem['status']) {
  if (status === 'hadir') {
    return { label: 'Hadir', textClass: 'text-[#0D7A70] dark:text-teal-300' }
  }
  if (status === 'terbuka') {
    return { label: 'Check-In Dibuka', textClass: 'text-[#0284C7] dark:text-sky-300' }
  }
  if (status === 'izin') {
    return { label: 'Izin', textClass: 'text-amber-700 dark:text-amber-300' }
  }
  if (status === 'tidak_hadir') {
    return { label: 'Tidak Hadir', textClass: 'text-rose-700 dark:text-rose-300' }
  }
  return { label: 'Terjadwal', textClass: 'text-slate-500 dark:text-slate-400' }
}

function handleEnroll() {
  if (!selectedEntry.value) return
  selectBatch(selectedEntry.value.batch.id)
  if (masterProfile.value) {
    void router.push({ name: 'talent-reenroll', params: { batchId: selectedEntry.value.batch.id } })
  } else {
    void router.push({ name: 'talent-onboarding' })
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && drawerSession.value) {
    drawerSession.value = null
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-attendance-page">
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
            Presensi &amp; Kehadiran
          </h1>
          <p class="text-sm text-slate-600 dark:text-slate-300">
            Konfirmasi kehadiran sesi live, pantau progres modul mingguan, dan kelola pengajuan izin
            secara terstruktur.
          </p>
        </div>

        <div v-if="!isLocked" class="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="attendance-export-csv-btn"
            class="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            @click="exportAttendanceCsv"
          >
            <Download class="size-3.5" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </button>
          <button
            v-if="!isReadOnlyHistory"
            type="button"
            class="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            @click="openLeaveFormFor()"
          >
            <FileCheck2 class="size-3.5 text-[#0284C7]" aria-hidden="true" />
            <span>Ajukan Izin</span>
          </button>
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
        Daftar {{ selectedEntry.shortLabel }} untuk Membuka Presensi
      </h2>
      <p class="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
        Rekap kehadiran sesi live dan modul mingguan akan aktif setelah Anda terdaftar pada batch
        ini.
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
      <!-- CALM STATUS BANNERS (PENDING VERIFICATION OR READ-ONLY ARCHIVE) -->
      <div
        v-if="isReadOnlyHistory && selectedEntry"
        class="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
      >
        <History class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span>
          Periode {{ selectedEntry.shortLabel }} berada dalam mode arsip baca-saja. Riwayat presensi
          tetap dapat diekspor sebagai referensi.
        </span>
      </div>
      <div
        v-else-if="isPendingVerification"
        class="flex items-start gap-2.5 rounded-xl border border-sky-200/80 bg-[#F0F9FF]/70 px-4 py-3 text-xs text-slate-700 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-slate-200"
      >
        <Info class="mt-0.5 size-4 shrink-0 text-[#0284C7]" aria-hidden="true" />
        <span>
          Pendaftaran Anda berstatus <strong>Menunggu Verifikasi</strong>. Anda tetap dapat meninjau
          jadwal sesi live dan mencoba simulasi check-in presensi untuk periode ini.
        </span>
      </div>

      <!-- 4 KPI METRIC CARDS -->
      <section
        aria-label="Ringkasan metrik presensi"
        data-testid="attendance-kpi-grid"
        class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div
          class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
        >
          <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Kehadiran Live</p>
          <p
            class="mt-2 text-2xl font-bold tabular-nums"
            :class="
              attendanceStats.percent >= 80
                ? 'text-[#0D7A70] dark:text-teal-300'
                : 'text-amber-700 dark:text-amber-300'
            "
          >
            {{ attendanceStats.percent }}%
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Syarat kelulusan minimal ≥ 80%
          </p>
        </div>

        <div
          class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
        >
          <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Sesi Dihadiri</p>
          <p class="mt-2 text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
            {{ attendanceStats.attendedCount
            }}<span class="text-base font-medium text-slate-400"> / {{ sessions.length }}</span>
          </p>
          <p class="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {{ attendanceStats.eligibleCount }} sesi sudah/sedang berlangsung
          </p>
        </div>

        <div
          class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
        >
          <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Modul Mingguan</p>
          <p class="mt-2 text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
            {{ modulePercent }}%
          </p>
          <p class="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {{ validCompletedModules }} dari {{ materials.length }} modul selesai
          </p>
        </div>

        <div
          class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
        >
          <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Status Izin</p>
          <p class="mt-2 text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
            {{ attendanceStore.leaveRequests.length }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {{
              pendingLeaveCount > 0
                ? `${pendingLeaveCount} menunggu review mentor`
                : 'Tidak ada izin tertunda'
            }}
          </p>
        </div>
      </section>

      <!-- PRIORITY LIVE CHECK-IN ACTION CARD -->
      <section
        v-if="openSession && !isReadOnlyHistory"
        data-testid="live-checkin-card"
        class="rounded-2xl border border-teal-200/80 bg-teal-50/45 p-5 sm:p-6 dark:border-teal-900/50 dark:bg-teal-950/25"
      >
        <div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div class="flex items-start gap-3.5">
            <div
              class="grid size-11 shrink-0 place-items-center rounded-xl bg-[#0D7A70] text-white"
            >
              <Radio class="size-5" aria-hidden="true" />
            </div>
            <div class="space-y-1">
              <p class="text-xs font-bold text-[#0D7A70] dark:text-teal-300">
                Presensi Sesi Live Terbuka · {{ openSession.timeRange }}
              </p>
              <h2 class="text-base font-bold text-slate-950 dark:text-white">
                {{ openSession.sessionNumber }}: {{ openSession.topic }}
              </h2>
              <p class="text-xs text-slate-600 dark:text-slate-300">
                Mentor: {{ openSession.mentorName }} · {{ openSession.mentorRole }}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="confirm-live-checkin-btn"
              class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white transition hover:bg-[#084260]"
              @click="handleCheckIn(openSession)"
            >
              <CheckCircle2 class="size-4" aria-hidden="true" />
              <span>Konfirmasi Kehadiran Sesi</span>
            </button>
            <button
              type="button"
              class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              @click="openLeaveFormFor(openSession.id)"
            >
              <span>Ajukan Izin</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 3 STRUCTURED TABS -->
      <section
        class="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950"
      >
        <div
          class="flex flex-wrap items-center gap-1 border-b border-slate-100 px-4 pt-3 dark:border-slate-800"
          role="tablist"
          aria-label="Kategori presensi"
        >
          <button
            type="button"
            role="tab"
            :aria-selected="activeTab === 'live'"
            data-testid="attendance-tab-live"
            class="inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition"
            :class="
              activeTab === 'live'
                ? 'border-[#0A5378] text-[#0A5378] dark:border-sky-400 dark:text-sky-300'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            "
            @click="activeTab = 'live'"
          >
            <Radio class="size-4" aria-hidden="true" />
            <span>Kehadiran Sesi Live</span>
            <span class="text-xs text-slate-400 tabular-nums">({{ sessions.length }})</span>
          </button>

          <button
            type="button"
            role="tab"
            :aria-selected="activeTab === 'modules'"
            data-testid="attendance-tab-modules"
            class="inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition"
            :class="
              activeTab === 'modules'
                ? 'border-[#0A5378] text-[#0A5378] dark:border-sky-400 dark:text-sky-300'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            "
            @click="activeTab = 'modules'"
          >
            <BookOpen class="size-4" aria-hidden="true" />
            <span>Modul Mingguan</span>
            <span class="text-xs text-slate-400 tabular-nums"
              >({{ validCompletedModules }}/{{ materials.length }})</span
            >
          </button>

          <button
            type="button"
            role="tab"
            :aria-selected="activeTab === 'leave'"
            data-testid="attendance-tab-leave"
            class="inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition"
            :class="
              activeTab === 'leave'
                ? 'border-[#0A5378] text-[#0A5378] dark:border-sky-400 dark:text-sky-300'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            "
            @click="activeTab = 'leave'"
          >
            <FileCheck2 class="size-4" aria-hidden="true" />
            <span>Pengajuan Izin</span>
            <span class="text-xs text-slate-400 tabular-nums"
              >({{ attendanceStore.leaveRequests.length }})</span
            >
          </button>
        </div>

        <!-- TAB 1: KEHADIRAN SESI LIVE -->
        <div v-if="activeTab === 'live'" class="overflow-x-auto">
          <table class="w-full min-w-[720px] text-left text-sm">
            <thead
              class="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400"
            >
              <tr>
                <th class="px-5 py-3.5">Sesi &amp; Topik</th>
                <th class="px-4 py-3.5">Tanggal</th>
                <th class="px-4 py-3.5">Mentor</th>
                <th class="px-4 py-3.5">Metode</th>
                <th class="px-4 py-3.5">Check-In</th>
                <th class="px-4 py-3.5">Status</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
              <tr
                v-for="s in sessions"
                :key="s.id"
                class="transition hover:bg-slate-50/60 dark:hover:bg-slate-900/40"
              >
                <td class="px-5 py-4">
                  <p class="font-mono text-[11px] font-bold text-[#0A5378] dark:text-sky-300">
                    {{ s.sessionNumber }}
                  </p>
                  <p class="mt-0.5 font-semibold text-slate-950 dark:text-white">{{ s.topic }}</p>
                </td>
                <td class="px-4 py-4 text-xs text-slate-600 tabular-nums dark:text-slate-300">
                  <p class="font-medium">{{ s.dateLabel }}</p>
                  <p class="text-slate-400">{{ s.timeRange }}</p>
                </td>
                <td class="px-4 py-4 text-xs text-slate-700 dark:text-slate-200">
                  <p class="font-semibold">{{ s.mentorName }}</p>
                  <p class="text-slate-400">{{ s.mentorRole }}</p>
                </td>
                <td class="px-4 py-4 text-xs text-slate-600 dark:text-slate-300">
                  {{ s.method }}
                </td>
                <td
                  class="px-4 py-4 text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200"
                >
                  {{ s.checkedInAt || '-' }}
                </td>
                <td
                  class="px-4 py-4 text-xs font-bold"
                  :class="sessionStatusMeta(s.status).textClass"
                >
                  {{ sessionStatusMeta(s.status).label }}
                </td>
                <td class="px-5 py-4 text-right">
                  <button
                    type="button"
                    :data-testid="`session-detail-btn-${s.id}`"
                    class="inline-flex min-h-9 items-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                    @click="drawerSession = s"
                  >
                    Detail
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- TAB 2: MODUL MINGGUAN -->
        <div v-else-if="activeTab === 'modules'" class="space-y-5 p-5 sm:p-6">
          <div
            v-if="moduleWeekGroups.length === 0"
            class="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400"
          >
            Belum ada modul kurikulum yang diterbitkan pada batch ini.
          </div>

          <div
            v-for="group in moduleWeekGroups"
            :key="group.week"
            class="rounded-2xl border border-slate-200/80 bg-slate-50/40 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900/40"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="text-sm font-bold text-slate-950 dark:text-white">{{ group.week }}</h3>
              <span class="text-xs font-semibold text-[#0A5378] tabular-nums dark:text-sky-300">
                {{ group.done }} / {{ group.items.length }} modul selesai
              </span>
            </div>
            <div
              class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
            >
              <div
                class="h-full rounded-full bg-[#0D7A70] transition-all duration-300"
                :style="{
                  width: `${group.items.length > 0 ? Math.round((group.done / group.items.length) * 100) : 0}%`,
                }"
              />
            </div>

            <div class="mt-3.5 space-y-2">
              <button
                v-for="mat in group.items"
                :key="mat.id"
                type="button"
                :disabled="isReadOnlyHistory"
                class="flex w-full items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3 text-left transition dark:bg-slate-950"
                :class="
                  completedMaterialIds.has(mat.id)
                    ? 'border-teal-200 dark:border-teal-900/60'
                    : 'border-slate-200/80 hover:border-sky-300 dark:border-slate-800 dark:hover:border-sky-800'
                "
                @click="toggleModuleDone(mat.id, mat.title)"
              >
                <div class="flex min-w-0 items-center gap-3">
                  <CheckCircle2
                    v-if="completedMaterialIds.has(mat.id)"
                    class="size-4 shrink-0 text-[#0D7A70]"
                    aria-hidden="true"
                  />
                  <Circle
                    v-else
                    class="size-4 shrink-0 text-slate-300 dark:text-slate-600"
                    aria-hidden="true"
                  />
                  <div class="min-w-0">
                    <p class="truncate text-sm font-semibold text-slate-950 dark:text-white">
                      {{ mat.title }}
                    </p>
                    <p class="text-xs text-slate-500 dark:text-slate-400">
                      {{ mat.duration_label || 'Belajar mandiri' }}
                    </p>
                  </div>
                </div>
                <span
                  class="shrink-0 text-xs font-semibold"
                  :class="
                    completedMaterialIds.has(mat.id)
                      ? 'text-[#0D7A70] dark:text-teal-300'
                      : 'text-slate-400'
                  "
                >
                  {{ completedMaterialIds.has(mat.id) ? 'Selesai' : 'Belum' }}
                </span>
              </button>
            </div>
          </div>
        </div>

        <!-- TAB 3: PENGAJUAN IZIN -->
        <div v-else class="grid grid-cols-1 gap-6 p-5 sm:p-6 xl:grid-cols-12">
          <!-- Left: Leave Request Form -->
          <form
            v-if="!isReadOnlyHistory"
            class="space-y-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5 xl:col-span-5 dark:border-slate-800 dark:bg-slate-900/50"
            @submit.prevent="submitLeaveRequest"
          >
            <div>
              <h3 class="text-sm font-bold text-slate-950 dark:text-white">
                Ajukan Izin Sesi Live
              </h3>
              <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Sampaikan alasan izin sebelum sesi dimulai agar mentor dapat mencatat status
                kehadiran Anda.
              </p>
            </div>

            <p
              v-if="leaveError"
              role="alert"
              class="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
            >
              {{ leaveError }}
            </p>

            <div class="space-y-1.5">
              <label
                for="leave-session"
                class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Pilih Sesi Live
              </label>
              <select
                id="leave-session"
                v-model="leaveForm.sessionId"
                class="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option v-for="s in sessions" :key="s.id" :value="s.id">
                  {{ s.sessionNumber }} · {{ s.topic }}
                </option>
              </select>
            </div>

            <div class="space-y-1.5">
              <span class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >Kategori</span
              >
              <div class="grid grid-cols-3 gap-2">
                <button
                  v-for="cat in LEAVE_CATEGORIES"
                  :key="cat"
                  type="button"
                  class="min-h-10 rounded-xl border text-xs font-semibold transition"
                  :class="
                    leaveForm.category === cat
                      ? 'border-[#0A5378] bg-[#0A5378] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                  "
                  @click="leaveForm.category = cat"
                >
                  {{ cat }}
                </button>
              </div>
            </div>

            <div class="space-y-1.5">
              <label
                for="leave-reason"
                class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Alasan Singkat
              </label>
              <textarea
                id="leave-reason"
                v-model="leaveForm.reason"
                rows="3"
                data-testid="leave-reason-input"
                placeholder="Jelaskan kendala atau alasan ketidakhadiran serta rencana mengejar rekaman sesi..."
                class="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div class="space-y-1.5">
              <label
                for="leave-attachment"
                class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Lampiran Pendukung (Opsional)
              </label>
              <input
                id="leave-attachment"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                class="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-200 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-800 hover:file:bg-slate-300 dark:text-slate-300 dark:file:bg-slate-800 dark:file:text-slate-200"
                @change="handleFileSelect"
              />
            </div>

            <button
              type="submit"
              data-testid="submit-leave-btn"
              class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0A5378] px-4 text-sm font-semibold text-white transition hover:bg-[#084260]"
            >
              <Send class="size-4" aria-hidden="true" />
              <span>Kirim Pengajuan Izin</span>
            </button>
          </form>

          <!-- Right: Leave History -->
          <div :class="isReadOnlyHistory ? 'xl:col-span-12' : 'xl:col-span-7'" class="space-y-3">
            <h3 class="text-sm font-bold text-slate-950 dark:text-white">Riwayat Pengajuan Izin</h3>
            <div
              v-if="attendanceStore.leaveRequests.length === 0"
              class="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400"
            >
              Belum ada pengajuan izin pada periode ini.
            </div>
            <article
              v-for="lr in attendanceStore.leaveRequests"
              :key="lr.id"
              class="rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"
            >
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span class="font-bold text-slate-900 dark:text-white">
                  {{ lr.category }} · {{ lr.createdAt }}
                </span>
                <span
                  class="font-semibold"
                  :class="
                    lr.status === 'Disetujui'
                      ? 'text-[#0D7A70] dark:text-teal-300'
                      : lr.status === 'Ditolak'
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-amber-700 dark:text-amber-300'
                  "
                >
                  {{ lr.status }}
                </span>
              </div>
              <p class="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {{ lr.sessionLabel }}
              </p>
              <p class="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {{ lr.reason }}
              </p>
              <p
                v-if="lr.attachmentName"
                class="mt-1.5 text-[11px] font-medium text-[#0284C7] dark:text-sky-300"
              >
                Lampiran: {{ lr.attachmentName }}
              </p>
            </article>
          </div>
        </div>
      </section>
    </template>

    <!-- SLIDE-OVER DRAWER FOR SESSION DETAIL -->
    <Teleport to="body">
      <div
        v-if="drawerSession"
        role="dialog"
        aria-modal="true"
        data-testid="attendance-session-drawer"
        class="fixed inset-0 z-50 flex justify-end bg-slate-950/50"
        @click.self="drawerSession = null"
      >
        <div
          class="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-950"
        >
          <div class="space-y-5">
            <div
              class="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800"
            >
              <div>
                <p class="font-mono text-xs font-bold text-[#0A5378] dark:text-sky-300">
                  {{ drawerSession.sessionNumber }}
                </p>
                <h2 class="mt-1 text-lg font-bold leading-snug text-slate-950 dark:text-white">
                  {{ drawerSession.topic }}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup panel detail sesi"
                class="grid size-9 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                @click="drawerSession = null"
              >
                <X class="size-4" aria-hidden="true" />
              </button>
            </div>

            <dl class="space-y-3 text-sm">
              <div class="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
                <CalendarClock class="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span>{{ drawerSession.dateLabel }} · {{ drawerSession.timeRange }}</span>
              </div>
              <div class="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
                <UserRound class="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span>{{ drawerSession.mentorName }} ({{ drawerSession.mentorRole }})</span>
              </div>
              <div class="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
                <Clock class="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span class="tabular-nums">
                  Status:
                  <strong :class="sessionStatusMeta(drawerSession.status).textClass">
                    {{ sessionStatusMeta(drawerSession.status).label }}
                  </strong>
                  <template v-if="drawerSession.checkedInAt">
                    · {{ drawerSession.checkedInAt }}</template
                  >
                </span>
              </div>
            </dl>

            <div
              class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <p class="text-xs font-bold text-slate-700 dark:text-slate-200">
                Ringkasan Materi Sesi
              </p>
              <p class="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {{ drawerSession.summary }}
              </p>
            </div>

            <div class="space-y-2.5">
              <a
                v-if="drawerSession.recordingUrl"
                :href="drawerSession.recordingUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <PlayCircle class="size-4 text-[#0284C7]" aria-hidden="true" />
                <span>Tonton Rekaman Sesi</span>
                <ExternalLink class="size-3.5 text-slate-400" aria-hidden="true" />
              </a>
              <a
                v-if="drawerSession.meetingUrl"
                :href="drawerSession.meetingUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-[#F0F9FF] px-4 text-sm font-semibold text-[#0A5378] transition hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200"
              >
                <span>Buka Tautan Ruang Live</span>
                <ExternalLink class="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div
            class="mt-6 flex items-center gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800"
          >
            <button
              v-if="drawerSession.status === 'terbuka' && !isReadOnlyHistory"
              type="button"
              class="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0A5378] px-4 text-sm font-semibold text-white transition hover:bg-[#084260]"
              @click="handleCheckIn(drawerSession)"
            >
              <CheckCircle2 class="size-4" aria-hidden="true" />
              <span>Konfirmasi Hadir</span>
            </button>
            <button
              type="button"
              class="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              @click="drawerSession = null"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
