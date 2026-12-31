<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  FileText,
  Filter,
  History,
  Link2,
  Lock,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Video,
} from 'lucide-vue-next'

import { useMyBatchContentQuery } from '../api/talent.queries'
import AccessLockedCard from '../components/AccessLockedCard.vue'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import type { BatchRoleScope, BatchTask, BatchTaskKind, TalentTaskSubmission } from '../types'
import { formatDateShortWib, formatDateTime } from '../utils/format'
import {
  type TaskSubmissionDisplayStatus,
  deadlineMeta,
  kindMeta,
  primaryCtaLabel,
  roleLabel,
  splitDeliverableItems,
  splitQaCriteriaItems,
  statusMeta,
} from '../utils/task-helpers'

type SortOption = 'order' | 'deadline_asc' | 'weight_desc'

const router = useRouter()
const { contentBatchId, selectedEntry, masterProfile, openReenroll, selectBatch, access } =
  useTalentBatchContext()

const batchContentQuery = useMyBatchContentQuery(() => contentBatchId.value)

const tasks = computed(() => batchContentQuery.data.value?.tasks ?? [])
const submissions = computed(() => batchContentQuery.data.value?.submissions ?? [])

const isLocked = computed(() => Boolean(selectedEntry.value?.isProgramLocked))
const isReadOnlyHistory = computed(() => Boolean(selectedEntry.value?.isHistory))
// Tugas yang pernah dikumpulkan tetap boleh dibaca, jadi kunci hanya bila memang tidak ada isinya.
const lockedApplication = computed(() => {
  const app = selectedEntry.value?.application
  return app && access.value.task_phases.length === 0 && tasks.value.length === 0 ? app : null
})

// Map taskId -> TalentTaskSubmission
const submissionByTaskId = computed(() => {
  const map = new Map<string, TalentTaskSubmission>()
  for (const sub of submissions.value) {
    map.set(sub.task_id, sub)
  }
  return map
})

function getSubmission(taskId: string): TalentTaskSubmission | null {
  return submissionByTaskId.value.get(taskId) ?? null
}

function getTaskStatus(taskId: string): TaskSubmissionDisplayStatus {
  const sub = getSubmission(taskId)
  if (!sub) return 'not_submitted'
  return sub.status
}

// =========================================================================
// KPI SUMMARY METRICS (100% DERIVED FROM REAL TASK & SUBMISSION DATA)
// =========================================================================
const kpiStats = computed(() => {
  const list = tasks.value
  let submittedCount = 0
  let gradedCount = 0
  let draftCount = 0
  let unsubmittedCount = 0
  let totalWeight = 0
  let practiceCount = 0
  let questionnaireCount = 0
  let requirementCount = 0

  let nearestDue: { task: BatchTask; dueMs: number } | null = null
  const now = Date.now()

  for (const task of list) {
    totalWeight += task.weight_percent || 0
    if (task.kind === 'assignment') practiceCount += 1
    else if (task.kind === 'questionnaire') questionnaireCount += 1
    else requirementCount += 1

    const st = getTaskStatus(task.id)
    if (st === 'graded') {
      gradedCount += 1
      submittedCount += 1
    } else if (st === 'submitted') {
      submittedCount += 1
    } else if (st === 'draft') {
      draftCount += 1
      unsubmittedCount += 1
    } else {
      unsubmittedCount += 1
    }

    if (st !== 'submitted' && st !== 'graded' && task.due_at) {
      const dueMs = new Date(task.due_at).getTime()
      if (Number.isFinite(dueMs)) {
        if (!nearestDue) {
          nearestDue = { task, dueMs }
        } else {
          const curUpcoming = dueMs >= now
          const prevUpcoming = nearestDue.dueMs >= now
          if (curUpcoming && !prevUpcoming) {
            nearestDue = { task, dueMs }
          } else if (curUpcoming === prevUpcoming && dueMs < nearestDue.dueMs) {
            nearestDue = { task, dueMs }
          }
        }
      }
    }
  }

  const progressPercent = list.length > 0 ? Math.round((submittedCount / list.length) * 100) : 0

  return {
    total: list.length,
    submittedCount,
    gradedCount,
    draftCount,
    unsubmittedCount,
    totalWeight,
    practiceCount,
    questionnaireCount,
    requirementCount,
    progressPercent,
    nearestDue,
  }
})

const nextActionTask = computed<BatchTask | null>(() => {
  if (tasks.value.length === 0) return null
  const draft = tasks.value.find((t) => getTaskStatus(t.id) === 'draft')
  if (draft) return draft
  const pending = tasks.value.find((t) => getTaskStatus(t.id) === 'not_submitted')
  return pending ?? tasks.value[0] ?? null
})

// =========================================================================
// FILTER, SEARCH & SORT CONTROLS
// =========================================================================
const searchQuery = ref('')
const kindFilter = ref<'all' | BatchTaskKind>('all')
const stageFilter = ref<string>('all')
const statusFilter = ref<'all' | TaskSubmissionDisplayStatus>('all')
const roleFilter = ref<'all' | BatchRoleScope>('all')
const sortBy = ref<SortOption>('order')
const mobileFiltersOpen = ref(false)
const expandedDescriptions = ref<Set<string>>(new Set())

const availableStages = computed(() => {
  const seen = new Set<string>()
  const out: string[] = []
  for (const t of tasks.value) {
    const label = t.stage_label.trim()
    if (label && !seen.has(label)) {
      seen.add(label)
      out.push(label)
    }
  }
  return out
})

const activeFilterCount = computed(() => {
  let n = 0
  if (kindFilter.value !== 'all') n += 1
  if (stageFilter.value !== 'all') n += 1
  if (statusFilter.value !== 'all') n += 1
  if (roleFilter.value !== 'all') n += 1
  if (sortBy.value !== 'order') n += 1
  return n
})

const hasAnyFilter = computed(
  () => searchQuery.value.trim().length > 0 || activeFilterCount.value > 0,
)

function resetFilters() {
  searchQuery.value = ''
  kindFilter.value = 'all'
  stageFilter.value = 'all'
  statusFilter.value = 'all'
  roleFilter.value = 'all'
  sortBy.value = 'order'
}

const filteredTasks = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const filtered = tasks.value.filter((task) => {
    if (kindFilter.value !== 'all' && task.kind !== kindFilter.value) return false
    if (stageFilter.value !== 'all' && task.stage_label.trim() !== stageFilter.value) return false
    if (roleFilter.value !== 'all' && task.role_scope !== roleFilter.value) return false
    if (statusFilter.value !== 'all' && getTaskStatus(task.id) !== statusFilter.value) return false
    if (q) {
      const hay =
        `${task.title} ${task.description} ${task.stage_label} ${task.deliverable} ${task.qa_criteria}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })

  if (sortBy.value === 'deadline_asc') {
    return [...filtered].sort((a, b) => {
      const da = a.due_at ? new Date(a.due_at).getTime() : Number.MAX_SAFE_INTEGER
      const db = b.due_at ? new Date(b.due_at).getTime() : Number.MAX_SAFE_INTEGER
      if (da !== db) return da - db
      return a.sort_order - b.sort_order
    })
  }
  if (sortBy.value === 'weight_desc') {
    return [...filtered].sort((a, b) => {
      if (b.weight_percent !== a.weight_percent) return b.weight_percent - a.weight_percent
      return a.sort_order - b.sort_order
    })
  }
  return [...filtered].sort((a, b) => a.sort_order - b.sort_order)
})

function toggleExpandDescription(taskId: string) {
  const next = new Set(expandedDescriptions.value)
  if (next.has(taskId)) next.delete(taskId)
  else next.add(taskId)
  expandedDescriptions.value = next
}

function handleEnroll() {
  const target = selectedEntry.value
  if (!target) return
  selectBatch(target.batch.id)
  if (masterProfile.value) {
    openReenroll(target.batch.id)
  } else {
    void router.push({ name: 'talent-onboarding' })
  }
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-tasks-page">
    <!-- =============================================================== -->
    <!-- WIDE ARCHITECTURAL HERO BANNER + SUBMISSION PROGRESS PANEL      -->
    <!-- =============================================================== -->
    <section
      class="overflow-hidden rounded-3xl border border-sky-200/80 bg-gradient-to-br from-white via-[#F0F9FF] to-[#ECFEFF] text-slate-900 shadow-xs dark:border-slate-800 dark:from-[#0F172A] dark:via-[#111C33] dark:to-[#0C292E] dark:text-white"
    >
      <div
        class="h-1.5 w-full bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#14B8A6]"
        aria-hidden="true"
      />
      <div
        class="grid grid-cols-1 gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-center"
      >
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span
              class="inline-flex max-w-full items-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50 px-3 py-1 text-xs font-bold text-[#0369A1] dark:border-sky-800 dark:bg-sky-950/70 dark:text-sky-200"
            >
              <ClipboardList class="size-3.5 shrink-0" aria-hidden="true" />
              <span class="truncate">{{
                selectedEntry?.batch.title || 'Bootcamp Zero to Project'
              }}</span>
            </span>
            <span
              v-if="selectedEntry?.badgeLabel"
              class="inline-flex items-center rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
            >
              {{ selectedEntry.badgeLabel }}
            </span>
            <span
              v-if="isLocked"
              class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200"
            >
              <Lock class="size-3.5" aria-hidden="true" />
              Terkunci Sebelum Enroll
            </span>
            <span
              v-else-if="isReadOnlyHistory"
              class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <History class="size-3.5" aria-hidden="true" />
              Mode Arsip (Read-Only)
            </span>
          </div>

          <h1
            class="mt-3 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl dark:text-white"
          >
            Tugas &amp; Proyek Bootcamp
          </h1>
          <p class="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Pantau deliverable, verifikasi checklist kriteria QA sebelum mengirim hasil, dan
            kumpulkan tugas praktik, kuesioner, maupun requirement proyek langsung dari halaman ini.
          </p>
        </div>

        <!-- Right Submission Progress Card -->
        <div
          v-if="!isLocked && !lockedApplication"
          class="min-w-0 rounded-2xl border border-sky-200/80 bg-white/95 p-4 shadow-xs sm:p-5 dark:border-slate-700/80 dark:bg-slate-900/85"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-slate-600 dark:text-slate-300">
              Progres Pengumpulan
            </span>
            <span class="text-lg font-extrabold text-[#0369A1] tabular-nums dark:text-sky-300">
              {{ kpiStats.progressPercent }}%
            </span>
          </div>

          <div
            class="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            role="progressbar"
            :aria-valuenow="kpiStats.progressPercent"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="Persentase pengumpulan tugas"
          >
            <div
              class="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-[#14B8A6] transition-all duration-300"
              :style="{ width: `${kpiStats.progressPercent}%` }"
            />
          </div>

          <p class="mt-2 text-xs text-slate-600 tabular-nums dark:text-slate-300">
            <template v-if="kpiStats.total > 0">
              {{ kpiStats.submittedCount }} dari {{ kpiStats.total }} item terkumpul
              <span v-if="kpiStats.draftCount > 0">({{ kpiStats.draftCount }} draf)</span>
            </template>
            <template v-else> Menunggu tugas diterbitkan mentor </template>
          </p>

          <RouterLink
            v-if="nextActionTask && !isReadOnlyHistory"
            :to="{
              name: 'talent-task-detail',
              params: { taskId: nextActionTask.id },
            }"
            data-testid="hero-next-task-btn"
            class="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0369A1] px-4 text-sm font-bold text-white shadow-xs transition hover:bg-[#075985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
          >
            <Send class="size-4 shrink-0" aria-hidden="true" />
            <span class="truncate">
              {{
                getTaskStatus(nextActionTask.id) === 'draft'
                  ? `Lanjutkan: ${nextActionTask.title}`
                  : getTaskStatus(nextActionTask.id) === 'not_submitted'
                    ? `Kerjakan: ${nextActionTask.title}`
                    : `Lihat: ${nextActionTask.title}`
              }}
            </span>
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- =============================================================== -->
    <!-- LOCKED STATE (UNENROLLED BATCH)                                 -->
    <!-- =============================================================== -->
    <section
      v-if="isLocked && selectedEntry"
      data-testid="tasks-locked-state"
      class="rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-950"
    >
      <div
        class="mx-auto grid size-14 place-items-center rounded-2xl bg-sky-50 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
      >
        <Lock class="size-6" aria-hidden="true" />
      </div>
      <h2 class="mt-4 text-lg font-extrabold text-gray-900 dark:text-white">
        Daftar {{ selectedEntry.shortLabel }} untuk Membuka Tugas &amp; Proyek
      </h2>
      <p class="mx-auto mt-1.5 max-w-lg text-sm text-gray-600 dark:text-gray-400">
        Periode {{ selectedEntry.batch.title }} belum aktif di akun Anda. Selesaikan konfirmasi
        singkat untuk melihat daftar tugas, kuesioner, dan requirement proyek.
      </p>
      <button
        type="button"
        class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-6 text-sm font-bold text-white shadow-xs hover:bg-[#075985]"
        @click="handleEnroll"
      >
        <span>Daftar {{ selectedEntry.shortLabel }}</span>
        <ArrowRight class="size-4" aria-hidden="true" />
      </button>
    </section>

    <AccessLockedCard
      v-else-if="lockedApplication && batchContentQuery.isSuccess.value"
      title="Tugas terkunci"
      :application="lockedApplication"
    />

    <!-- =============================================================== -->
    <!-- MAIN WORKSPACE                                                  -->
    <!-- =============================================================== -->
    <template v-else>
      <!-- Read-only History Notice -->
      <div
        v-if="isReadOnlyHistory && selectedEntry"
        class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200"
      >
        Anda sedang membuka arsip {{ selectedEntry.shortLabel }} ({{ selectedEntry.badgeLabel }}).
        Riwayat tugas dan penilaian tetap dapat dilihat dalam mode baca saja.
      </div>

      <!-- LOADING STATE -->
      <div v-if="batchContentQuery.isPending.value" aria-busy="true" class="space-y-5">
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <div
            v-for="idx in 5"
            :key="`kpi-sk-${idx}`"
            class="h-24 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
          />
        </div>
        <div class="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <div
            v-for="idx in 4"
            :key="`card-sk-${idx}`"
            class="h-72 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
          />
        </div>
      </div>

      <!-- ERROR STATE -->
      <section
        v-else-if="batchContentQuery.isError.value"
        role="alert"
        class="rounded-3xl border border-red-200 bg-white p-8 text-center dark:border-red-900/50 dark:bg-gray-950"
      >
        <AlertCircle class="mx-auto size-8 text-red-600" aria-hidden="true" />
        <h2 class="mt-3 text-base font-extrabold text-gray-900 dark:text-white">
          Gagal Memuat Daftar Tugas &amp; Proyek
        </h2>
        <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Koneksi ke server sempat terganggu saat mengambil data tugas batch ini.
        </p>
        <button
          type="button"
          class="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-sm font-bold text-white hover:bg-[#075985]"
          @click="batchContentQuery.refetch()"
        >
          <RefreshCw class="size-4" aria-hidden="true" />
          <span>Muat Ulang</span>
        </button>
      </section>

      <!-- EMPTY STATE (NO PUBLISHED TASKS) -->
      <section
        v-else-if="tasks.length === 0"
        data-testid="tasks-empty-state"
        class="rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-950"
      >
        <div
          class="mx-auto grid size-14 place-items-center rounded-2xl bg-teal-50 text-[#0F766E] dark:bg-teal-950/60 dark:text-teal-300"
        >
          <ClipboardList class="size-6" aria-hidden="true" />
        </div>
        <h2 class="mt-4 text-lg font-extrabold text-gray-900 dark:text-white">
          Belum Ada Tugas atau Proyek yang Diterbitkan
        </h2>
        <p class="mx-auto mt-1.5 max-w-lg text-sm text-gray-600 dark:text-gray-400">
          Pelajari modul pembelajaran terlebih dahulu sementara mentor menyiapkan daftar tugas
          praktik, kuesioner, dan requirement proyek.
        </p>
        <div class="mt-5 flex flex-wrap justify-center gap-3">
          <RouterLink
            :to="{ name: 'talent-curriculum' }"
            class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-sm font-bold text-white hover:bg-[#075985]"
          >
            <BookOpen class="size-4" aria-hidden="true" />
            <span>Buka Kurikulum &amp; Materi</span>
          </RouterLink>
        </div>
      </section>

      <!-- CONTENT LOADED -->
      <template v-else>
        <!-- ============================================================= -->
        <!-- 5-CARD TASK SUMMARY / KPI STRIP                               -->
        <!-- ============================================================= -->
        <section
          aria-label="Ringkasan tugas dan bobot"
          data-testid="tasks-kpi-strip"
          class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
        >
          <div
            class="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-950"
          >
            <p class="text-xs font-semibold text-gray-500 dark:text-gray-400">Total Tugas</p>
            <p class="mt-1.5 text-2xl font-extrabold text-gray-950 tabular-nums dark:text-white">
              {{ kpiStats.total }}
            </p>
            <p class="mt-1 text-[11px] text-gray-500 tabular-nums dark:text-gray-400">
              {{ kpiStats.practiceCount }} praktik · {{ kpiStats.questionnaireCount }} kuesioner ·
              {{ kpiStats.requirementCount }} proyek
            </p>
          </div>

          <div
            class="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-xs dark:border-emerald-900/50 dark:bg-emerald-950/20"
          >
            <p class="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              Sudah Dikumpulkan
            </p>
            <p
              class="mt-1.5 text-2xl font-extrabold text-emerald-900 tabular-nums dark:text-emerald-200"
            >
              {{ kpiStats.submittedCount }}
            </p>
            <p class="mt-1 text-[11px] text-emerald-700 tabular-nums dark:text-emerald-300/90">
              {{
                kpiStats.gradedCount > 0
                  ? `${kpiStats.gradedCount} sudah dinilai mentor`
                  : 'Menunggu review mentor'
              }}
            </p>
          </div>

          <div
            class="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 shadow-xs dark:border-amber-900/50 dark:bg-amber-950/20"
          >
            <p class="text-xs font-semibold text-amber-900 dark:text-amber-300">
              Belum Dikumpulkan
            </p>
            <p
              class="mt-1.5 text-2xl font-extrabold text-amber-950 tabular-nums dark:text-amber-200"
            >
              {{ kpiStats.unsubmittedCount }}
            </p>
            <p class="mt-1 text-[11px] text-amber-800 tabular-nums dark:text-amber-300/90">
              {{
                kpiStats.draftCount > 0
                  ? `Termasuk ${kpiStats.draftCount} draf tersimpan`
                  : 'Siap dikerjakan bertahap'
              }}
            </p>
          </div>

          <div
            class="rounded-2xl border border-sky-200/80 bg-sky-50/40 p-4 shadow-xs dark:border-sky-900/50 dark:bg-sky-950/20"
          >
            <p class="text-xs font-semibold text-[#0369A1] dark:text-sky-300">Total Bobot Nilai</p>
            <p class="mt-1.5 text-2xl font-extrabold text-[#0B2B6B] tabular-nums dark:text-sky-200">
              {{ kpiStats.totalWeight }}%
            </p>
            <p class="mt-1 text-[11px] text-sky-800/80 dark:text-sky-300/90">
              Akumulasi komponen asesmen
            </p>
          </div>

          <div
            class="col-span-2 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs sm:col-span-1 dark:border-gray-800 dark:bg-gray-950"
          >
            <p class="text-xs font-semibold text-gray-500 dark:text-gray-400">Tenggat Terdekat</p>
            <template v-if="kpiStats.nearestDue">
              <p class="mt-1.5 text-lg font-extrabold text-gray-950 tabular-nums dark:text-white">
                {{ formatDateShortWib(kpiStats.nearestDue.task.due_at) }}
              </p>
              <p
                class="mt-1 truncate text-[11px] font-medium text-[#0369A1] dark:text-sky-300"
                :title="kpiStats.nearestDue.task.title"
              >
                {{ kpiStats.nearestDue.task.title }}
              </p>
            </template>
            <template v-else>
              <p class="mt-1.5 text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                Semua Terkumpul
              </p>
              <p class="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                Tidak ada tenggat tertunda
              </p>
            </template>
          </div>
        </section>

        <!-- ============================================================= -->
        <!-- FILTER, SEARCH & SORT TOOLBAR (COLLAPSIBLE ON MOBILE)         -->
        <!-- ============================================================= -->
        <section
          aria-label="Filter dan pencarian tugas"
          class="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-950"
        >
          <div class="flex flex-wrap items-center gap-2.5">
            <!-- Search Input -->
            <div class="relative min-w-0 flex-1">
              <Search
                class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gray-400"
                aria-hidden="true"
              />
              <input
                v-model="searchQuery"
                type="search"
                data-testid="tasks-search-input"
                placeholder="Cari judul tugas, deskripsi, output deliverable, atau kriteria QA..."
                aria-label="Cari tugas dan proyek"
                class="min-h-11 w-full rounded-xl border border-gray-200 bg-gray-50 pr-4 pl-10 text-sm text-gray-900 placeholder:text-gray-500 focus:border-[#0369A1] focus:bg-white focus:outline-2 focus:outline-[#0369A1]/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder:text-gray-400"
              />
            </div>

            <!-- Mobile Filter Collapsible Trigger -->
            <button
              type="button"
              class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 text-xs font-bold text-gray-800 hover:bg-gray-50 md:hidden dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              :aria-expanded="mobileFiltersOpen"
              @click="mobileFiltersOpen = !mobileFiltersOpen"
            >
              <Filter class="size-4" aria-hidden="true" />
              <span>Filter</span>
              <span
                v-if="activeFilterCount > 0"
                class="rounded-full bg-[#0369A1] px-1.5 py-0.5 text-[10px] font-extrabold text-white tabular-nums"
              >
                {{ activeFilterCount }}
              </span>
            </button>

            <!-- Desktop Selects -->
            <div
              class="w-full flex-wrap items-center gap-2 md:flex md:w-auto"
              :class="mobileFiltersOpen ? 'flex' : 'hidden'"
            >
              <select
                v-model="stageFilter"
                data-testid="tasks-stage-filter"
                aria-label="Filter tahap atau minggu"
                class="min-h-11 flex-1 rounded-xl border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-800 focus:border-[#0369A1] md:flex-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              >
                <option value="all">Semua Tahap</option>
                <option v-for="st in availableStages" :key="st" :value="st">{{ st }}</option>
              </select>

              <select
                v-model="statusFilter"
                data-testid="tasks-status-filter"
                aria-label="Filter status pengumpulan"
                class="min-h-11 flex-1 rounded-xl border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-800 focus:border-[#0369A1] md:flex-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              >
                <option value="all">Semua Status</option>
                <option value="not_submitted">Belum Dikumpulkan</option>
                <option value="draft">Draf</option>
                <option value="submitted">Terkumpul</option>
                <option value="revision_requested">Perlu Revisi</option>
                <option value="graded">Dinilai</option>
              </select>

              <select
                v-model="roleFilter"
                data-testid="tasks-role-filter"
                aria-label="Filter peran"
                class="min-h-11 flex-1 rounded-xl border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-800 focus:border-[#0369A1] md:flex-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              >
                <option value="all">Semua Peran</option>
                <option value="solution_engineer">Solution Engineer (SA &amp; Builder)</option>
                <option value="qa">QA (Quality Assurance)</option>
              </select>

              <select
                v-model="sortBy"
                data-testid="tasks-sort-select"
                aria-label="Urutkan tugas"
                class="min-h-11 flex-1 rounded-xl border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-800 focus:border-[#0369A1] md:flex-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              >
                <option value="order">Urutkan: Tahap Modul</option>
                <option value="deadline_asc">Urutkan: Tenggat Terdekat</option>
                <option value="weight_desc">Urutkan: Bobot Terbesar</option>
              </select>

              <button
                type="button"
                aria-label="Muat ulang daftar tugas"
                class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
                :disabled="batchContentQuery.isFetching.value"
                @click="batchContentQuery.refetch()"
              >
                <RefreshCw
                  class="size-4"
                  :class="{ 'animate-spin': batchContentQuery.isFetching.value }"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          <!-- Category Quick Chips + Reset -->
          <div
            class="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 dark:border-gray-800"
          >
            <div
              class="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filter tipe tugas"
            >
              <button
                type="button"
                data-testid="kind-chip-all"
                class="min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors"
                :class="
                  kindFilter === 'all'
                    ? 'border-[#0369A1] bg-[#0369A1] text-white'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800'
                "
                @click="kindFilter = 'all'"
              >
                Semua ({{ kpiStats.total }})
              </button>
              <button
                type="button"
                data-testid="kind-chip-assignment"
                class="min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors"
                :class="
                  kindFilter === 'assignment'
                    ? 'border-[#0369A1] bg-[#0369A1] text-white'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800'
                "
                @click="kindFilter = 'assignment'"
              >
                Tugas Praktik ({{ kpiStats.practiceCount }})
              </button>
              <button
                type="button"
                data-testid="kind-chip-questionnaire"
                class="min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors"
                :class="
                  kindFilter === 'questionnaire'
                    ? 'border-[#0369A1] bg-[#0369A1] text-white'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800'
                "
                @click="kindFilter = 'questionnaire'"
              >
                Kuesioner ({{ kpiStats.questionnaireCount }})
              </button>
              <button
                type="button"
                data-testid="kind-chip-project_requirement"
                class="min-h-9 rounded-full border px-3.5 text-xs font-bold transition-colors"
                :class="
                  kindFilter === 'project_requirement'
                    ? 'border-[#0369A1] bg-[#0369A1] text-white'
                    : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800'
                "
                @click="kindFilter = 'project_requirement'"
              >
                Requirement Proyek ({{ kpiStats.requirementCount }})
              </button>
            </div>

            <button
              v-if="hasAnyFilter"
              type="button"
              class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-[#0369A1] hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950/50"
              @click="resetFilters"
            >
              <RotateCcw class="size-3.5" aria-hidden="true" />
              <span>Reset Filter</span>
            </button>
          </div>
        </section>

        <!-- FILTERED EMPTY STATE -->
        <section
          v-if="filteredTasks.length === 0"
          data-testid="tasks-filter-empty"
          class="rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-950"
        >
          <p class="text-base font-extrabold text-gray-900 dark:text-white">
            Tidak ada tugas yang sesuai dengan filter saat ini
          </p>
          <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Coba ubah kata kunci pencarian, pilihan tahap, atau status pengumpulan.
          </p>
          <button
            type="button"
            class="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 text-sm font-bold text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
            @click="resetFilters"
          >
            <RotateCcw class="size-4" aria-hidden="true" />
            <span>Tampilkan Semua Tugas</span>
          </button>
        </section>

        <!-- ============================================================= -->
        <!-- WIDE 2-COLUMN TASK CARD GRID                                  -->
        <!-- ============================================================= -->
        <div v-else data-testid="tasks-grid" class="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <article
            v-for="task in filteredTasks"
            :key="task.id"
            :data-testid="`task-card-${task.id}`"
            class="flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition hover:border-sky-300 hover:shadow-md dark:bg-gray-950 dark:hover:border-sky-700"
            :class="
              getTaskStatus(task.id) === 'submitted' || getTaskStatus(task.id) === 'graded'
                ? 'border-emerald-200/90 dark:border-emerald-900/60'
                : getTaskStatus(task.id) === 'draft'
                  ? 'border-amber-200/90 dark:border-amber-900/60'
                  : getTaskStatus(task.id) === 'revision_requested'
                    ? 'border-rose-300 dark:border-rose-900/60'
                    : 'border-gray-200 dark:border-gray-800'
            "
          >
            <div class="space-y-4">
              <!-- Top Row: Meta Pills + Status Badge -->
              <div class="flex flex-wrap items-start justify-between gap-2.5">
                <div class="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px]">
                  <span
                    class="rounded-full border px-2.5 py-0.5 font-bold"
                    :class="kindMeta(task.kind).badgeClass"
                  >
                    {{ kindMeta(task.kind).label }}
                  </span>
                  <span
                    v-if="task.stage_label"
                    class="rounded-full border border-gray-200 bg-gray-100 px-2.5 py-0.5 font-semibold text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
                  >
                    {{ task.stage_label }}
                  </span>
                  <span
                    class="rounded-full border border-gray-200 bg-white px-2.5 py-0.5 font-semibold text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                  >
                    {{ roleLabel(task.role_scope) }}
                  </span>
                  <span
                    v-if="task.weight_percent > 0"
                    class="rounded-full bg-[#0B2B6B] px-2.5 py-0.5 font-extrabold text-white tabular-nums dark:bg-sky-700"
                  >
                    Bobot {{ task.weight_percent }}%
                  </span>
                </div>

                <!-- Semantic Submission Status Pill -->
                <div class="flex shrink-0 items-center gap-1.5">
                  <span
                    v-if="getSubmission(task.id)?.score != null"
                    class="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white tabular-nums"
                  >
                    Nilai {{ getSubmission(task.id)?.score }}
                  </span>
                  <span
                    class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
                    :class="statusMeta(getTaskStatus(task.id)).badgeClass"
                  >
                    <span
                      class="size-1.5 rounded-full"
                      :class="statusMeta(getTaskStatus(task.id)).dotClass"
                      aria-hidden="true"
                    />
                    {{ statusMeta(getTaskStatus(task.id)).label }}
                  </span>
                </div>
              </div>

              <!-- Title + Deadline Chip -->
              <div>
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <RouterLink
                    :to="{ name: 'talent-task-detail', params: { taskId: task.id } }"
                    class="group/title block"
                  >
                    <h2
                      class="text-base leading-snug font-extrabold text-gray-950 transition group-hover/title:text-[#0369A1] sm:text-lg dark:text-white dark:group-hover/title:text-sky-300"
                    >
                      {{ task.title }}
                    </h2>
                  </RouterLink>
                </div>

                <div
                  v-if="deadlineMeta(task.due_at, getTaskStatus(task.id))"
                  class="mt-2 flex flex-wrap items-center gap-2"
                >
                  <span
                    class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums"
                    :class="deadlineMeta(task.due_at, getTaskStatus(task.id))?.chipClass"
                  >
                    <CalendarClock class="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{{ deadlineMeta(task.due_at, getTaskStatus(task.id))?.text }}</span>
                    <span
                      v-if="deadlineMeta(task.due_at, getTaskStatus(task.id))?.hint"
                      class="font-extrabold"
                    >
                      · {{ deadlineMeta(task.due_at, getTaskStatus(task.id))?.hint }}
                    </span>
                  </span>
                </div>

                <div v-if="task.description" class="mt-2.5">
                  <p
                    class="text-sm leading-relaxed text-gray-600 dark:text-gray-300"
                    :class="expandedDescriptions.has(task.id) ? '' : 'line-clamp-2'"
                  >
                    {{ task.description }}
                  </p>
                  <button
                    v-if="task.description.length > 140"
                    type="button"
                    class="mt-1 text-xs font-bold text-[#0369A1] hover:underline dark:text-sky-300"
                    @click="toggleExpandDescription(task.id)"
                  >
                    {{ expandedDescriptions.has(task.id) ? 'Ringkas' : 'Selengkapnya' }}
                  </button>
                </div>
              </div>

              <!-- Structured 2-Column Content: Deliverables Chips + QA Checklist -->
              <div v-if="task.deliverable || task.qa_criteria" class="grid gap-3 sm:grid-cols-2">
                <!-- Deliverables as Scannable Chips -->
                <div
                  v-if="task.deliverable"
                  class="rounded-2xl border border-gray-200/80 bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-900/70"
                >
                  <p
                    class="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-gray-600 dark:text-gray-300"
                  >
                    <ClipboardCheck
                      class="size-3.5 text-[#0369A1] dark:text-sky-400"
                      aria-hidden="true"
                    />
                    <span>Output / Deliverable</span>
                  </p>
                  <ul class="mt-2.5 space-y-1.5">
                    <li
                      v-for="(chip, cIdx) in splitDeliverableItems(task.deliverable)"
                      :key="`${task.id}-del-${cIdx}`"
                      class="flex items-start gap-2 rounded-xl border border-gray-200/80 bg-white px-2.5 py-2 text-xs font-medium text-gray-800 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-200"
                    >
                      <Video
                        v-if="chip.kind === 'video'"
                        class="mt-0.5 size-3.5 shrink-0 text-indigo-600 dark:text-indigo-400"
                        aria-hidden="true"
                      />
                      <Link2
                        v-else-if="chip.kind === 'repo' || chip.kind === 'link'"
                        class="mt-0.5 size-3.5 shrink-0 text-[#0369A1] dark:text-sky-400"
                        aria-hidden="true"
                      />
                      <FileText
                        v-else
                        class="mt-0.5 size-3.5 shrink-0 text-[#0F766E] dark:text-teal-400"
                        aria-hidden="true"
                      />
                      <span class="leading-snug">{{ chip.text }}</span>
                    </li>
                  </ul>
                </div>

                <!-- QA Criteria as Scannable Checklist -->
                <div
                  v-if="task.qa_criteria"
                  class="rounded-2xl border border-teal-200/80 bg-teal-50/50 p-3.5 dark:border-teal-900/50 dark:bg-teal-950/20"
                >
                  <p
                    class="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-teal-900 dark:text-teal-300"
                  >
                    <ShieldCheck
                      class="size-3.5 text-[#0F766E] dark:text-teal-400"
                      aria-hidden="true"
                    />
                    <span>Kriteria QA / Kelayakan</span>
                  </p>
                  <ul class="mt-2.5 space-y-1.5">
                    <li
                      v-for="(qaItem, qIdx) in splitQaCriteriaItems(task.qa_criteria)"
                      :key="`${task.id}-qa-${qIdx}`"
                      class="flex items-start gap-2 text-xs leading-snug text-gray-800 dark:text-gray-200"
                    >
                      <span
                        class="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full"
                        :class="
                          getSubmission(task.id)?.qa_checks?.[qIdx]
                            ? 'bg-emerald-600 text-white'
                            : 'bg-teal-100 text-teal-800 dark:bg-teal-900/70 dark:text-teal-200'
                        "
                      >
                        <Check class="size-2.5" aria-hidden="true" />
                      </span>
                      <span>{{ qaItem }}</span>
                    </li>
                  </ul>
                </div>
              </div>

              <!-- Questionnaire Preview Pill -->
              <div
                v-if="task.kind === 'questionnaire' && task.questions.length > 0"
                class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 text-xs dark:border-slate-900/50 dark:bg-slate-950/25"
              >
                <span class="font-bold text-slate-900 dark:text-slate-200">
                  Formulir Kuesioner Terstruktur ({{ task.questions.length }} pertanyaan)
                </span>
                <span class="text-slate-700 dark:text-slate-300">
                  Dapat disimpan sebagai draf kapan saja
                </span>
              </div>
            </div>

            <!-- Action Footer -->
            <div
              class="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4 dark:border-gray-800"
            >
              <div
                class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400"
              >
                <template v-if="getSubmission(task.id)?.submitted_at">
                  <span
                    class="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-300"
                  >
                    <CheckCircle2 class="size-3.5 shrink-0" aria-hidden="true" />
                    <span
                      >Terkumpul {{ formatDateTime(getSubmission(task.id)?.submitted_at) }}</span
                    >
                  </span>
                </template>
                <template v-else-if="getTaskStatus(task.id) === 'draft'">
                  <span
                    class="inline-flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300"
                  >
                    <Clock class="size-3.5 shrink-0" aria-hidden="true" />
                    <span
                      >Draf tersimpan {{ formatDateTime(getSubmission(task.id)?.updated_at) }}</span
                    >
                  </span>
                </template>
                <template v-else>
                  <span>Belum ada pengumpulan</span>
                </template>

                <span
                  v-if="getSubmission(task.id)?.mentor_feedback"
                  class="inline-flex items-center gap-1 font-bold text-[#0369A1] dark:text-sky-300"
                >
                  <MessageSquare class="size-3" aria-hidden="true" />
                  <span>Ada catatan mentor</span>
                </span>
              </div>

              <div class="flex flex-wrap items-center gap-2">
                <RouterLink
                  :to="{ name: 'talent-task-detail', params: { taskId: task.id } }"
                  :data-testid="`task-detail-btn-${task.id}`"
                  class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 text-xs font-bold text-gray-800 transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800"
                >
                  <span>Lihat Detail</span>
                </RouterLink>

                <RouterLink
                  v-if="!isReadOnlyHistory || getTaskStatus(task.id) === 'graded'"
                  :to="{
                    name: 'talent-task-detail',
                    params: { taskId: task.id },
                  }"
                  :data-testid="`task-submit-btn-${task.id}`"
                  class="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
                  :class="
                    getTaskStatus(task.id) === 'graded'
                      ? 'bg-[#0F766E] text-white hover:bg-teal-800'
                      : getTaskStatus(task.id) === 'submitted'
                        ? 'border border-sky-300 bg-sky-50 text-[#0369A1] hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200 dark:hover:bg-sky-900/70'
                        : 'bg-[#0369A1] text-white hover:bg-[#075985]'
                  "
                >
                  <Award
                    v-if="getTaskStatus(task.id) === 'graded'"
                    class="size-3.5"
                    aria-hidden="true"
                  />
                  <Send v-else class="size-3.5" aria-hidden="true" />
                  <span>{{ primaryCtaLabel(task, getTaskStatus(task.id)) }}</span>
                </RouterLink>
              </div>
            </div>
          </article>
        </div>
      </template>
    </template>
  </div>
</template>
