<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  History,
  Link2,
  Lock,
  MessageSquare,
  Save,
  Send,
  ShieldCheck,
  Video,
} from 'lucide-vue-next'

import { useMyBatchContentQuery, useUpsertMyTaskSubmissionMutation } from '../api/talent.queries'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import type { BatchTask, TalentTaskSubmission } from '../types'
import { formatDateTime } from '../utils/format'
import {
  type TaskSubmissionDisplayStatus,
  deadlineMeta,
  isValidHttpUrl,
  kindMeta,
  roleLabel,
  splitDeliverableItems,
  splitQaCriteriaItems,
  statusMeta,
} from '../utils/task-helpers'

const route = useRoute()
const router = useRouter()
const { selectedEntry, masterProfile, openReenroll, selectBatch } = useTalentBatchContext()

const batchId = computed(() => selectedEntry.value?.batch.id ?? '')
const batchContentQuery = useMyBatchContentQuery(() => batchId.value)
const upsertSubmissionMutation = useUpsertMyTaskSubmissionMutation()

const tasks = computed(() => {
  const list = batchContentQuery.data.value?.tasks ?? []
  return [...list].sort((a, b) => a.sort_order - b.sort_order)
})

const submissions = computed(() => batchContentQuery.data.value?.submissions ?? [])
const isLocked = computed(() => Boolean(selectedEntry.value?.isProgramLocked))
const isReadOnlyHistory = computed(() => Boolean(selectedEntry.value?.isHistory))

const taskId = computed(() => String(route.params.taskId ?? ''))

const taskIndex = computed(() => tasks.value.findIndex((t) => t.id === taskId.value))
const task = computed<BatchTask | null>(() =>
  taskIndex.value >= 0 ? (tasks.value[taskIndex.value] ?? null) : null,
)
const prevTask = computed<BatchTask | null>(() =>
  taskIndex.value > 0 ? (tasks.value[taskIndex.value - 1] ?? null) : null,
)
const nextTask = computed<BatchTask | null>(() =>
  taskIndex.value >= 0 && taskIndex.value < tasks.value.length - 1
    ? (tasks.value[taskIndex.value + 1] ?? null)
    : null,
)

const submission = computed<TalentTaskSubmission | null>(() => {
  if (!task.value) return null
  return submissions.value.find((s) => s.task_id === task.value?.id) ?? null
})

const taskStatus = computed<TaskSubmissionDisplayStatus>(() => {
  if (!submission.value) return 'not_submitted'
  return submission.value.status
})

const canEditSubmission = computed(
  () => !isLocked.value && !isReadOnlyHistory.value && taskStatus.value !== 'graded',
)

const deliverables = computed(() =>
  task.value ? splitDeliverableItems(task.value.deliverable) : [],
)
const qaItems = computed(() => (task.value ? splitQaCriteriaItems(task.value.qa_criteria) : []))
const dueInfo = computed(() =>
  task.value ? deadlineMeta(task.value.due_at, taskStatus.value) : null,
)

// =========================================================================
// FORM STATE (SYNCS AUTOMATICALLY WITH TASK & EXISTING SUBMISSION)
// =========================================================================
const formState = reactive({
  submission_url: '',
  demo_url: '',
  notes: '',
  answers: [] as string[],
  qa_checks: [] as boolean[],
})

const submitError = ref('')
const submitSuccess = ref('')

function hydrateForm(currentTask: BatchTask | null, existing: TalentTaskSubmission | null) {
  submitError.value = ''
  if (!currentTask) return
  const criteria = splitQaCriteriaItems(currentTask.qa_criteria)
  formState.submission_url = existing?.submission_url ?? ''
  formState.demo_url = existing?.demo_url ?? ''
  formState.notes = existing?.notes ?? ''
  formState.answers = currentTask.questions.map((_, idx) => existing?.answers?.[idx] ?? '')
  formState.qa_checks = criteria.map((_, idx) => Boolean(existing?.qa_checks?.[idx]))
}

watch(
  [task, submission],
  ([nextT, nextSub], [prevT]) => {
    if (nextT?.id !== prevT?.id) {
      submitSuccess.value = ''
    }
    hydrateForm(nextT, nextSub)
  },
  { immediate: true },
)

const checkedQaCount = computed(() => formState.qa_checks.filter(Boolean).length)
const answeredQuestionCount = computed(
  () => formState.answers.filter((a) => (a ?? '').trim().length > 0).length,
)

function toggleQaCheck(index: number) {
  if (!canEditSubmission.value) return
  formState.qa_checks[index] = !formState.qa_checks[index]
}

async function handleSaveSubmission(targetStatus: 'draft' | 'submitted') {
  if (!task.value || !batchId.value || !canEditSubmission.value) return
  submitError.value = ''
  submitSuccess.value = ''

  if (task.value.kind === 'questionnaire') {
    if (targetStatus === 'submitted') {
      for (let i = 0; i < task.value.questions.length; i += 1) {
        const q = task.value.questions[i]
        if (q?.required && !(formState.answers[i] ?? '').trim()) {
          submitError.value = `Pertanyaan nomor ${i + 1} wajib diisi sebelum mengirim kuesioner.`
          return
        }
      }
    }
  } else {
    const primaryUrl = formState.submission_url.trim()
    const demoUrl = formState.demo_url.trim()
    const notes = formState.notes.trim()

    if (primaryUrl && !isValidHttpUrl(primaryUrl)) {
      submitError.value = 'Tautan utama harus diawali http:// atau https://.'
      return
    }
    if (demoUrl && !isValidHttpUrl(demoUrl)) {
      submitError.value = 'Tautan demo/video harus diawali http:// atau https://.'
      return
    }
    if (targetStatus === 'submitted' && !primaryUrl && !demoUrl && !notes) {
      submitError.value =
        'Lengkapi minimal tautan hasil kerja (repo/dokumen), tautan demo/video, atau catatan pengumpulan.'
      return
    }
  }

  try {
    await upsertSubmissionMutation.mutateAsync({
      batchId: batchId.value,
      taskId: task.value.id,
      payload: {
        status: targetStatus,
        submission_url: formState.submission_url.trim(),
        demo_url: formState.demo_url.trim(),
        notes: formState.notes.trim(),
        answers: [...formState.answers],
        qa_checks: [...formState.qa_checks],
      },
    })
    submitSuccess.value =
      targetStatus === 'draft'
        ? 'Draf pengumpulan berhasil disimpan. Anda dapat melanjutkannya kapan saja.'
        : task.value.kind === 'questionnaire'
          ? 'Jawaban kuesioner berhasil dikirim dan tercatat di sistem.'
          : 'Pengumpulan tugas berhasil dikirim dan siap ditinjau mentor.'
  } catch (err: unknown) {
    submitError.value =
      err instanceof Error ? err.message : 'Gagal menyimpan pengumpulan tugas. Coba lagi.'
  }
}

function handleEnrollOpenBatch() {
  if (!selectedEntry.value) return
  if (masterProfile.value) {
    openReenroll(selectedEntry.value.batch.id)
    return
  }
  selectBatch(selectedEntry.value.batch.id)
  router.push({ name: 'talent-onboarding' })
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-task-detail-page">
    <!-- TOP NAVIGATION BAR: BACK + PREV/NEXT TASK -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2.5">
        <RouterLink
          :to="{ name: 'talent-tasks' }"
          data-testid="back-to-tasks-btn"
          class="inline-flex min-h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-bold text-gray-800 shadow-2xs transition hover:border-sky-300 hover:bg-sky-50/70 hover:text-[#0369A1] dark:border-gray-800 dark:bg-gray-900 dark:text-gray-100 dark:hover:border-sky-800 dark:hover:bg-sky-950/40 dark:hover:text-sky-300"
        >
          <ArrowLeft class="size-4" aria-hidden="true" />
          <span>Kembali ke Tugas &amp; Proyek</span>
        </RouterLink>

        <span
          v-if="task?.stage_label"
          class="hidden items-center gap-1.5 text-xs font-medium text-gray-500 sm:inline-flex dark:text-gray-400"
        >
          <span>/</span>
          <span>{{ task.stage_label }}</span>
        </span>
      </div>

      <div v-if="tasks.length > 1 && task" class="flex items-center gap-2">
        <span class="text-xs font-semibold text-gray-500 dark:text-gray-400">
          Item {{ taskIndex + 1 }} dari {{ tasks.length }}
        </span>
        <RouterLink
          v-if="prevTask"
          :to="{ name: 'talent-task-detail', params: { taskId: prevTask.id } }"
          data-testid="prev-task-btn"
          class="inline-flex min-h-9 items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 text-xs font-bold text-gray-700 transition hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          <ChevronLeft class="size-3.5" aria-hidden="true" />
          <span>Sebelumnya</span>
        </RouterLink>
        <RouterLink
          v-if="nextTask"
          :to="{ name: 'talent-task-detail', params: { taskId: nextTask.id } }"
          data-testid="next-task-btn"
          class="inline-flex min-h-9 items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 text-xs font-bold text-gray-700 transition hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          <span>Berikutnya</span>
          <ChevronRight class="size-3.5" aria-hidden="true" />
        </RouterLink>
      </div>
    </div>

    <!-- LOCKED BATCH STATE -->
    <section
      v-if="isLocked"
      class="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 shadow-xs dark:border-amber-900/60 dark:bg-amber-950/20"
    >
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-start gap-3.5">
          <div
            class="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200"
          >
            <Lock class="size-5" aria-hidden="true" />
          </div>
          <div class="space-y-1">
            <h1 class="text-base font-extrabold text-amber-950 dark:text-amber-100">
              Akses Tugas &amp; Proyek Terkunci
            </h1>
            <p class="max-w-2xl text-sm leading-relaxed text-amber-900/90 dark:text-amber-200/90">
              Selesaikan pendaftaran {{ selectedEntry?.shortLabel || 'batch baru' }} untuk membuka
              detail brief dan formulir pengumpulan tugas.
            </p>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0369A1] px-5 text-sm font-bold text-white shadow-xs transition hover:bg-[#075985]"
          @click="handleEnrollOpenBatch"
        >
          <span>Daftar {{ selectedEntry?.shortLabel || 'Batch' }}</span>
          <ArrowRight class="size-4" aria-hidden="true" />
        </button>
      </div>
    </section>

    <!-- LOADING SKELETON -->
    <div v-else-if="batchContentQuery.isLoading.value" class="space-y-6">
      <div class="h-44 animate-pulse rounded-2xl bg-gray-100 dark:bg-gray-900" />
      <div class="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div class="h-96 animate-pulse rounded-2xl bg-gray-100 xl:col-span-7 dark:bg-gray-900" />
        <div class="h-96 animate-pulse rounded-2xl bg-gray-100 xl:col-span-5 dark:bg-gray-900" />
      </div>
    </div>

    <!-- NOT FOUND STATE -->
    <section
      v-else-if="!task"
      data-testid="task-not-found"
      class="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center dark:border-gray-700 dark:bg-gray-950"
    >
      <div
        class="mx-auto grid size-14 place-items-center rounded-2xl bg-sky-50 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
      >
        <ClipboardList class="size-7" aria-hidden="true" />
      </div>
      <h1 class="mt-4 text-lg font-extrabold text-gray-950 dark:text-white">
        Tugas tidak ditemukan pada batch ini
      </h1>
      <p class="mx-auto mt-1.5 max-w-md text-sm text-gray-600 dark:text-gray-400">
        Tugas mungkin berasal dari batch lain atau sudah tidak ditayangkan. Kembali ke daftar tugas
        untuk memilih item yang aktif.
      </p>
      <RouterLink
        :to="{ name: 'talent-tasks' }"
        class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-sm font-bold text-white transition hover:bg-[#075985]"
      >
        <ArrowLeft class="size-4" aria-hidden="true" />
        <span>Kembali ke Daftar Tugas</span>
      </RouterLink>
    </section>

    <!-- MAIN FULL-PAGE DETAIL & SUBMISSION WORKSPACE -->
    <template v-else>
      <!-- Read-only history banner -->
      <div
        v-if="isReadOnlyHistory"
        class="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3.5 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200"
      >
        <History class="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden="true" />
        <p>
          Anda sedang melihat arsip tugas
          <strong>{{ selectedEntry?.batch.title }}</strong> (mode baca saja).
        </p>
      </div>

      <!-- FULL-WIDTH ARCHITECTURAL TASK HEADER -->
      <section
        class="relative overflow-hidden rounded-2xl border border-sky-200/80 bg-gradient-to-br from-[#F0F9FF] via-white to-[#ECFDF5] p-6 shadow-xs sm:p-7 dark:border-sky-900/50 dark:from-[#082F49]/70 dark:via-gray-950 dark:to-[#042F2E]/60"
      >
        <div
          class="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-sky-200/35 blur-3xl dark:bg-sky-800/20"
          aria-hidden="true"
        />

        <div class="relative space-y-4">
          <!-- Meta Row -->
          <div class="flex flex-wrap items-center justify-between gap-2.5">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold"
                :class="kindMeta(task.kind).badgeClass"
              >
                {{ kindMeta(task.kind).label }}
              </span>
              <span
                v-if="task.stage_label"
                class="inline-flex items-center rounded-full border border-gray-200 bg-white/90 px-3 py-1 text-xs font-semibold text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
              >
                {{ task.stage_label }}
              </span>
              <span
                class="inline-flex items-center rounded-full border border-gray-200 bg-white/90 px-3 py-1 text-xs font-semibold text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
              >
                {{ roleLabel(task.role_scope) }}
              </span>
              <span
                v-if="task.weight_percent > 0"
                class="inline-flex items-center rounded-full bg-[#0369A1] px-3 py-1 text-xs font-extrabold text-white dark:bg-sky-600"
              >
                Bobot {{ task.weight_percent }}%
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <span
                v-if="submission?.score !== null && submission?.score !== undefined"
                class="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-extrabold text-white"
              >
                <Award class="size-3.5" aria-hidden="true" />
                <span>Nilai {{ submission.score }}</span>
              </span>
              <span
                data-testid="detail-status-pill"
                class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
                :class="statusMeta(taskStatus).badgeClass"
              >
                <span
                  class="size-1.5 rounded-full"
                  :class="statusMeta(taskStatus).dotClass"
                  aria-hidden="true"
                />
                {{ statusMeta(taskStatus).label }}
              </span>
            </div>
          </div>

          <!-- Title -->
          <div class="space-y-1.5">
            <p class="text-xs font-bold tracking-wide text-[#0369A1] dark:text-sky-300">
              {{ selectedEntry?.batch.title || 'Bootcamp Zero to Project' }}
            </p>
            <h1
              class="text-2xl font-extrabold tracking-tight text-gray-950 sm:text-3xl dark:text-white"
            >
              {{ task.title }}
            </h1>
          </div>

          <!-- Quick Meta Strip -->
          <div class="flex flex-wrap items-center gap-2.5 pt-1">
            <span
              v-if="dueInfo"
              class="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold"
              :class="dueInfo.chipClass"
            >
              <CalendarClock class="size-3.5 shrink-0" aria-hidden="true" />
              <span>{{ dueInfo.text }}</span>
              <span v-if="dueInfo.hint" class="font-bold">· {{ dueInfo.hint }}</span>
            </span>

            <span
              v-if="submission?.submitted_at"
              class="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/90 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <CheckCircle2 class="size-3.5 shrink-0" aria-hidden="true" />
              <span>Terkumpul {{ formatDateTime(submission.submitted_at) }}</span>
            </span>

            <span
              v-else-if="taskStatus === 'draft' && submission?.updated_at"
              class="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
            >
              <Clock class="size-3.5 shrink-0" aria-hidden="true" />
              <span>Draf tersimpan {{ formatDateTime(submission.updated_at) }}</span>
            </span>

            <span
              v-if="deliverables.length > 0"
              class="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
            >
              <ClipboardCheck class="size-3.5 shrink-0 text-[#0369A1] dark:text-sky-400" />
              <span>{{ deliverables.length }} output deliverable</span>
            </span>

            <span
              v-if="qaItems.length > 0"
              class="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
            >
              <ShieldCheck class="size-3.5 shrink-0 text-[#0F766E] dark:text-teal-400" />
              <span>{{ qaItems.length }} kriteria QA</span>
            </span>
          </div>
        </div>
      </section>

      <!-- WIDE 2-COLUMN WORKSPACE: LEFT = BRIEF/DELIVERABLE/QA | RIGHT = SUBMISSION FORM -->
      <div class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <!-- LEFT COLUMN (7/12): EVALUATION, BRIEF, DELIVERABLES & QA CHECKLIST -->
        <div class="min-w-0 space-y-6 xl:col-span-7">
          <!-- Mentor Evaluation Card (when graded or feedback exists) -->
          <section
            v-if="submission?.mentor_feedback || taskStatus === 'graded'"
            data-testid="mentor-feedback-card"
            class="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-6 shadow-2xs dark:border-emerald-900/60 dark:bg-emerald-950/30"
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex items-center gap-2.5">
                <div
                  class="grid size-10 place-items-center rounded-xl bg-emerald-600 text-white shadow-2xs"
                >
                  <Award class="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 class="text-base font-extrabold text-emerald-950 dark:text-emerald-100">
                    Hasil Penilaian &amp; Catatan Mentor
                  </h2>
                  <p
                    v-if="submission?.graded_at"
                    class="text-xs font-medium text-emerald-800/80 dark:text-emerald-300/80"
                  >
                    Dinilai pada {{ formatDateTime(submission.graded_at) }}
                  </p>
                </div>
              </div>
              <div
                v-if="submission?.score !== null && submission?.score !== undefined"
                class="rounded-xl bg-white px-4 py-2 text-right shadow-2xs ring-1 ring-emerald-200 dark:bg-gray-950 dark:ring-emerald-800"
              >
                <p
                  class="text-[10px] font-extrabold tracking-wider text-emerald-700 uppercase dark:text-emerald-300"
                >
                  Skor QA
                </p>
                <p class="text-2xl font-extrabold text-emerald-950 dark:text-emerald-100">
                  {{ submission.score }}
                </p>
              </div>
            </div>
            <p
              class="mt-4 rounded-xl border border-emerald-200/80 bg-white/90 p-4 text-sm leading-relaxed whitespace-pre-line text-emerald-950 dark:border-emerald-900/50 dark:bg-gray-950/70 dark:text-emerald-100"
            >
              {{
                submission?.mentor_feedback ||
                'Pengumpulan Anda sudah dinilai oleh mentor tanpa catatan tambahan.'
              }}
            </p>
          </section>

          <!-- Brief & Instruksi Lengkap -->
          <section
            class="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs dark:border-gray-800 dark:bg-gray-950"
          >
            <div class="flex items-center gap-2.5">
              <div
                class="grid size-9 place-items-center rounded-xl bg-sky-50 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
              >
                <BookOpen class="size-4.5" aria-hidden="true" />
              </div>
              <div>
                <h2 class="text-base font-extrabold text-gray-950 dark:text-white">
                  Brief &amp; Instruksi Tugas
                </h2>
                <p class="text-xs text-gray-500 dark:text-gray-400">
                  Pahami ruang lingkup pengerjaan sebelum menyiapkan hasil akhir.
                </p>
              </div>
            </div>
            <p
              class="mt-4 text-sm leading-relaxed whitespace-pre-line text-gray-700 dark:text-gray-300"
            >
              {{
                task.description ||
                'Ikuti panduan deliverable dan kriteria kelayakan QA di bawah ini untuk menyelesaikan tugas.'
              }}
            </p>
          </section>

          <!-- Output / Deliverable -->
          <section
            v-if="deliverables.length > 0"
            class="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs dark:border-gray-800 dark:bg-gray-950"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2.5">
                <div
                  class="grid size-9 place-items-center rounded-xl bg-sky-50 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
                >
                  <ClipboardCheck class="size-4.5" aria-hidden="true" />
                </div>
                <div>
                  <h2 class="text-base font-extrabold text-gray-950 dark:text-white">
                    Output / Deliverable yang Diminta
                  </h2>
                  <p class="text-xs text-gray-500 dark:text-gray-400">
                    Pastikan seluruh komponen output berikut tercakup dalam tautan yang Anda kirim.
                  </p>
                </div>
              </div>
              <span
                class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {{ deliverables.length }} item
              </span>
            </div>

            <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div
                v-for="(chip, idx) in deliverables"
                :key="`${task.id}-deliv-${idx}`"
                class="flex items-start gap-3 rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div
                  class="grid size-8 shrink-0 place-items-center rounded-lg bg-white text-[#0369A1] shadow-2xs ring-1 ring-slate-200/80 dark:bg-gray-950 dark:text-sky-300 dark:ring-slate-700"
                >
                  <Video v-if="chip.kind === 'video'" class="size-4" aria-hidden="true" />
                  <Link2 v-else-if="chip.kind === 'repo'" class="size-4" aria-hidden="true" />
                  <ExternalLink
                    v-else-if="chip.kind === 'link'"
                    class="size-4"
                    aria-hidden="true"
                  />
                  <FileText v-else class="size-4" aria-hidden="true" />
                </div>
                <div class="min-w-0">
                  <p
                    class="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase dark:text-slate-400"
                  >
                    Output {{ idx + 1 }}
                  </p>
                  <p class="mt-0.5 text-sm font-semibold text-gray-900 dark:text-gray-100">
                    {{ chip.text }}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <!-- Kriteria QA / Kelayakan (Interactive Self-Check when editable) -->
          <section
            v-if="qaItems.length > 0"
            class="rounded-2xl border border-teal-200/80 bg-teal-50/40 p-6 shadow-2xs dark:border-teal-900/50 dark:bg-teal-950/20"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2.5">
                <div
                  class="grid size-9 place-items-center rounded-xl bg-teal-100 text-[#0F766E] dark:bg-teal-900/60 dark:text-teal-300"
                >
                  <ShieldCheck class="size-4.5" aria-hidden="true" />
                </div>
                <div>
                  <h2 class="text-base font-extrabold text-teal-950 dark:text-teal-100">
                    Kriteria QA &amp; Kelayakan
                  </h2>
                  <p class="text-xs text-teal-800/80 dark:text-teal-300/80">
                    {{
                      canEditSubmission
                        ? 'Centang setiap poin di bawah sebagai verifikasi mandiri sebelum mengumpulkan tugas.'
                        : 'Daftar kriteria kualitas yang menjadi acuan penilaian mentor.'
                    }}
                  </p>
                </div>
              </div>

              <span
                class="rounded-full border border-teal-200 bg-white px-3 py-1 text-xs font-extrabold text-[#0F766E] dark:border-teal-800 dark:bg-gray-950 dark:text-teal-300"
              >
                {{ checkedQaCount }} / {{ qaItems.length }} terverifikasi
              </span>
            </div>

            <div class="mt-4 space-y-2.5">
              <button
                v-for="(item, idx) in qaItems"
                :key="`${task.id}-qa-${idx}`"
                type="button"
                :disabled="!canEditSubmission"
                :data-testid="`qa-check-item-${idx}`"
                class="flex w-full items-start gap-3 rounded-xl border bg-white p-3.5 text-left transition dark:bg-gray-950"
                :class="
                  formState.qa_checks[idx]
                    ? 'border-emerald-300 ring-1 ring-emerald-200 dark:border-emerald-800 dark:ring-emerald-900/60'
                    : canEditSubmission
                      ? 'border-teal-200/80 hover:border-teal-400 dark:border-teal-900/60 dark:hover:border-teal-700'
                      : 'border-teal-100 dark:border-teal-900/40'
                "
                @click="toggleQaCheck(idx)"
              >
                <span
                  class="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border transition"
                  :class="
                    formState.qa_checks[idx]
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-gray-300 bg-white text-transparent dark:border-gray-600 dark:bg-gray-900'
                  "
                >
                  <Check class="size-3.5" aria-hidden="true" />
                </span>
                <span
                  class="text-sm leading-relaxed font-medium"
                  :class="
                    formState.qa_checks[idx]
                      ? 'text-emerald-950 dark:text-emerald-100'
                      : 'text-gray-800 dark:text-gray-200'
                  "
                >
                  {{ item }}
                </span>
              </button>
            </div>
          </section>
        </div>

        <!-- RIGHT COLUMN (5/12): STICKY SUBMISSION / QUESTIONNAIRE FORM PANEL -->
        <aside
          id="pengumpulan"
          data-testid="task-submission-panel"
          class="min-w-0 rounded-2xl border border-gray-200 bg-white p-6 shadow-xs xl:sticky xl:top-6 xl:col-span-5 dark:border-gray-800 dark:bg-gray-950"
        >
          <div
            class="flex items-start justify-between gap-3 border-b border-gray-100 pb-4 dark:border-gray-800"
          >
            <div class="flex items-center gap-2.5">
              <div
                class="grid size-10 shrink-0 place-items-center rounded-xl bg-[#0369A1] text-white shadow-2xs"
              >
                <MessageSquare
                  v-if="task.kind === 'questionnaire'"
                  class="size-5"
                  aria-hidden="true"
                />
                <Send v-else class="size-5" aria-hidden="true" />
              </div>
              <div>
                <h2 class="text-base font-extrabold text-gray-950 dark:text-white">
                  {{
                    !canEditSubmission
                      ? 'Ringkasan Pengumpulan'
                      : task.kind === 'questionnaire'
                        ? 'Formulir Kuesioner'
                        : 'Pengumpulan Hasil Kerja'
                  }}
                </h2>
                <p class="text-xs text-gray-500 dark:text-gray-400">
                  {{
                    !canEditSubmission
                      ? 'Pengumpulan sudah dikunci karena telah dinilai atau batch selesai.'
                      : task.kind === 'questionnaire'
                        ? `${answeredQuestionCount} dari ${task.questions.length} pertanyaan terjawab`
                        : 'Simpan sebagai draf kapan saja atau kirim final untuk review mentor.'
                  }}
                </p>
              </div>
            </div>
          </div>

          <!-- Success Alert -->
          <div
            v-if="submitSuccess"
            role="status"
            data-testid="submission-success-banner"
            class="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
          >
            <CheckCircle2 class="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>{{ submitSuccess }}</span>
          </div>

          <!-- Error Alert -->
          <div
            v-if="submitError"
            role="alert"
            data-testid="submission-error-banner"
            class="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
          >
            <AlertCircle class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{{ submitError }}</span>
          </div>

          <!-- READ-ONLY VIEW (GRADED OR HISTORY BATCH) -->
          <div v-if="!canEditSubmission" class="mt-5 space-y-4">
            <template v-if="task.kind === 'questionnaire'">
              <div
                v-if="task.questions.length === 0"
                class="rounded-xl border border-dashed border-gray-200 p-4 text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400"
              >
                Tidak ada daftar pertanyaan pada kuesioner ini.
              </div>
              <div
                v-for="(q, idx) in task.questions"
                :key="`${task.id}-ro-q-${idx}`"
                class="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-900/60"
              >
                <p class="text-xs font-bold text-gray-500 dark:text-gray-400">
                  {{ idx + 1 }}. {{ q.question }}
                </p>
                <p class="mt-1.5 text-sm font-semibold text-gray-950 dark:text-white">
                  {{ formState.answers[idx] || 'Belum diisi' }}
                </p>
              </div>
            </template>

            <template v-else>
              <div
                v-if="!submission"
                class="rounded-xl border border-dashed border-gray-200 p-5 text-center text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400"
              >
                Belum ada data pengumpulan yang tercatat untuk tugas ini.
              </div>
              <div v-else class="space-y-3">
                <div
                  v-if="submission.submission_url"
                  class="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-900/60"
                >
                  <p
                    class="text-[11px] font-bold tracking-wider text-gray-500 uppercase dark:text-gray-400"
                  >
                    Tautan Repositori / Dokumen
                  </p>
                  <a
                    :href="submission.submission_url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="mt-1 inline-flex items-center gap-1.5 text-sm font-bold break-all text-[#0369A1] hover:underline dark:text-sky-300"
                  >
                    <span>{{ submission.submission_url }}</span>
                    <ExternalLink class="size-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </div>

                <div
                  v-if="submission.demo_url"
                  class="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-900/60"
                >
                  <p
                    class="text-[11px] font-bold tracking-wider text-gray-500 uppercase dark:text-gray-400"
                  >
                    Tautan Video / Demo
                  </p>
                  <a
                    :href="submission.demo_url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="mt-1 inline-flex items-center gap-1.5 text-sm font-bold break-all text-[#0369A1] hover:underline dark:text-sky-300"
                  >
                    <span>{{ submission.demo_url }}</span>
                    <ExternalLink class="size-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </div>

                <div
                  v-if="submission.notes"
                  class="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-gray-900/60"
                >
                  <p
                    class="text-[11px] font-bold tracking-wider text-gray-500 uppercase dark:text-gray-400"
                  >
                    Catatan Pengumpulan
                  </p>
                  <p
                    class="mt-1 text-sm leading-relaxed whitespace-pre-line text-gray-800 dark:text-gray-200"
                  >
                    {{ submission.notes }}
                  </p>
                </div>
              </div>
            </template>
          </div>

          <!-- EDITABLE QUESTIONNAIRE FORM -->
          <form
            v-else-if="task.kind === 'questionnaire'"
            class="mt-5 space-y-5"
            @submit.prevent="handleSaveSubmission('submitted')"
          >
            <div
              v-if="task.questions.length === 0"
              class="rounded-xl border border-dashed border-gray-200 p-4 text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400"
            >
              Mentor belum menambahkan daftar pertanyaan pada kuesioner ini.
            </div>

            <div
              v-for="(q, idx) in task.questions"
              :key="`${task.id}-q-${idx}`"
              class="space-y-2 rounded-2xl border border-gray-200 bg-gray-50/50 p-4 dark:border-gray-800 dark:bg-gray-900/50"
            >
              <label class="block text-sm font-bold text-gray-900 dark:text-white">
                <span>{{ idx + 1 }}. {{ q.question }}</span>
                <span v-if="q.required" class="ml-1 text-rose-600">*</span>
              </label>

              <div v-if="q.type === 'single_choice' && q.options?.length" class="space-y-2 pt-1">
                <label
                  v-for="opt in q.options"
                  :key="opt"
                  class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border bg-white px-3.5 py-2.5 text-sm transition dark:bg-gray-950"
                  :class="
                    formState.answers[idx] === opt
                      ? 'border-[#0369A1] bg-sky-50/70 font-semibold text-gray-950 ring-1 ring-[#0369A1] dark:border-sky-500 dark:bg-sky-950/50 dark:text-white'
                      : 'border-gray-200 text-gray-700 hover:border-sky-300 dark:border-gray-700 dark:text-gray-200 dark:hover:border-sky-800'
                  "
                >
                  <input
                    v-model="formState.answers[idx]"
                    type="radio"
                    :name="`question-${idx}`"
                    :value="opt"
                    class="size-4 accent-[#0369A1]"
                  />
                  <span>{{ opt }}</span>
                </label>
              </div>

              <textarea
                v-else-if="q.type === 'textarea'"
                v-model="formState.answers[idx]"
                rows="3"
                placeholder="Tuliskan jawaban Anda di sini..."
                class="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 transition focus:border-[#0369A1] focus:ring-2 focus:ring-sky-500/20 focus:outline-none dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />

              <input
                v-else
                v-model="formState.answers[idx]"
                type="text"
                placeholder="Tuliskan jawaban singkat Anda..."
                class="h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm text-gray-900 transition focus:border-[#0369A1] focus:ring-2 focus:ring-sky-500/20 focus:outline-none dark:border-gray-700 dark:bg-gray-950 dark:text-white"
              />
            </div>

            <div class="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                data-testid="save-draft-submission-btn"
                :disabled="upsertSubmissionMutation.isPending.value"
                class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/70"
                @click="handleSaveSubmission('draft')"
              >
                <Save class="size-4" aria-hidden="true" />
                <span>Simpan Draf</span>
              </button>
              <button
                type="submit"
                data-testid="submit-task-final-btn"
                :disabled="upsertSubmissionMutation.isPending.value"
                class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-sm font-bold text-white shadow-xs transition hover:bg-[#075985] disabled:opacity-60"
              >
                <Send class="size-4" aria-hidden="true" />
                <span>
                  {{
                    upsertSubmissionMutation.isPending.value
                      ? 'Menyimpan...'
                      : taskStatus === 'submitted'
                        ? 'Perbarui Kuesioner'
                        : 'Kirim Kuesioner'
                  }}
                </span>
              </button>
            </div>
          </form>

          <!-- EDITABLE ASSIGNMENT / PROJECT REQUIREMENT FORM -->
          <form v-else class="mt-5 space-y-4" @submit.prevent="handleSaveSubmission('submitted')">
            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <label
                  for="detail-submission-url"
                  class="block text-sm font-bold text-gray-900 dark:text-white"
                >
                  Tautan Repositori GitHub / Dokumen Hasil
                </label>
                <a
                  v-if="isValidHttpUrl(formState.submission_url)"
                  :href="formState.submission_url.trim()"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 text-xs font-bold text-[#0369A1] hover:underline dark:text-sky-300"
                >
                  <span>Uji Tautan</span>
                  <ExternalLink class="size-3" aria-hidden="true" />
                </a>
              </div>
              <input
                id="detail-submission-url"
                v-model="formState.submission_url"
                type="url"
                data-testid="submission-url-input"
                placeholder="https://github.com/username/nama-proyek atau tautan Google Drive"
                class="h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm text-gray-900 transition focus:border-[#0369A1] focus:ring-2 focus:ring-sky-500/20 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </div>

            <div class="space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <label
                  for="detail-demo-url"
                  class="block text-sm font-bold text-gray-900 dark:text-white"
                >
                  Tautan Video Penjelasan / Staging Demo (Opsional)
                </label>
                <a
                  v-if="isValidHttpUrl(formState.demo_url)"
                  :href="formState.demo_url.trim()"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 text-xs font-bold text-[#0369A1] hover:underline dark:text-sky-300"
                >
                  <span>Uji Tautan</span>
                  <ExternalLink class="size-3" aria-hidden="true" />
                </a>
              </div>
              <input
                id="detail-demo-url"
                v-model="formState.demo_url"
                type="url"
                data-testid="submission-demo-url-input"
                placeholder="https://www.loom.com/share/... atau https://youtu.be/..."
                class="h-11 w-full rounded-xl border border-gray-300 bg-white px-3.5 text-sm text-gray-900 transition focus:border-[#0369A1] focus:ring-2 focus:ring-sky-500/20 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </div>

            <div class="space-y-1.5">
              <label
                for="detail-notes"
                class="block text-sm font-bold text-gray-900 dark:text-white"
              >
                Catatan Pengumpulan / Penjelasan Singkat
              </label>
              <textarea
                id="detail-notes"
                v-model="formState.notes"
                rows="4"
                data-testid="submission-notes-input"
                placeholder="Jelaskan ringkas fitur yang diselesaikan, akun demo (jika ada), atau kendala yang ingin didiskusikan dengan mentor..."
                class="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 transition focus:border-[#0369A1] focus:ring-2 focus:ring-sky-500/20 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              />
            </div>

            <!-- QA Checklist Sync Indicator -->
            <div
              v-if="qaItems.length > 0"
              class="flex items-center justify-between gap-3 rounded-xl border border-teal-200/80 bg-teal-50/50 px-3.5 py-2.5 text-xs dark:border-teal-900/50 dark:bg-teal-950/30"
            >
              <div class="flex items-center gap-2 font-semibold text-teal-950 dark:text-teal-100">
                <ShieldCheck class="size-4 shrink-0 text-[#0F766E] dark:text-teal-400" />
                <span>Verifikasi Mandiri QA</span>
              </div>
              <span class="font-extrabold text-[#0F766E] dark:text-teal-300">
                {{ checkedQaCount }} / {{ qaItems.length }} dicentang
              </span>
            </div>

            <div class="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                data-testid="save-draft-submission-btn"
                :disabled="upsertSubmissionMutation.isPending.value"
                class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 text-sm font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-60 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/70"
                @click="handleSaveSubmission('draft')"
              >
                <Save class="size-4" aria-hidden="true" />
                <span>Simpan Draf</span>
              </button>
              <button
                type="submit"
                data-testid="submit-task-final-btn"
                :disabled="upsertSubmissionMutation.isPending.value"
                class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-sm font-bold text-white shadow-xs transition hover:bg-[#075985] disabled:opacity-60"
              >
                <Send class="size-4" aria-hidden="true" />
                <span>
                  {{
                    upsertSubmissionMutation.isPending.value
                      ? 'Menyimpan...'
                      : taskStatus === 'submitted'
                        ? 'Perbarui Pengumpulan'
                        : 'Kumpulkan Tugas'
                  }}
                </span>
              </button>
            </div>
          </form>
        </aside>
      </div>
    </template>
  </div>
</template>
