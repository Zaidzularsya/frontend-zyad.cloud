<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  History,
  Lock,
  Megaphone,
  Radio,
  ShieldCheck,
  UserRound,
  Wallet,
} from 'lucide-vue-next'

import { useAuthStore } from '@/stores/auth.store'

import { useMyBatchContentQuery, useMyTalentDocumentsQuery } from '../api/talent.queries'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import { APPLICATION_STATUS_META } from '../constants'
import {
  formatDateShort,
  formatDateShortWib,
  formatExpectedRate,
  roleInterestLabel,
} from '../utils/format'
import {
  buildBatchLiveSessions,
  computeAttendancePercent,
  readAttendanceState,
  readCompletedMaterialIds,
} from '../utils/talent-local-state'

const router = useRouter()
const auth = useAuthStore()
const {
  portalQuery,
  selectedEntry,
  masterProfile,
  eligibleOpenBatch,
  historyEntries,
  activeBatchProgressPercent,
  selectBatch,
} = useTalentBatchContext()

const batchId = computed(() => selectedEntry.value?.batch.id ?? '')
const batchContentQuery = useMyBatchContentQuery(() => batchId.value)
const documentsQuery = useMyTalentDocumentsQuery()

const materials = computed(() => batchContentQuery.data.value?.materials ?? [])
const tasks = computed(() => batchContentQuery.data.value?.tasks ?? [])
const submissions = computed(() => batchContentQuery.data.value?.submissions ?? [])
const announcements = computed(() =>
  (batchContentQuery.data.value?.announcements ?? []).filter(
    (a) => !a.category || a.category === 'pengumuman',
  ),
)
const schedules = computed(() => batchContentQuery.data.value?.schedules ?? [])
const documents = computed(() => documentsQuery.data.value ?? [])

const statusMeta = computed(() => {
  const st = selectedEntry.value?.application?.status
  return st ? APPLICATION_STATUS_META[st] : null
})

const displayName = computed(() => {
  const full =
    selectedEntry.value?.application?.full_name ||
    masterProfile.value?.full_name ||
    auth.user?.name ||
    'Peserta Bootcamp'
  return full.split(' ')[0] || full
})

// Curriculum completion synced with TalentCurriculumPage
const completedMaterialIds = computed(() => readCompletedMaterialIds(auth.user?.id, batchId.value))
const completedMaterialCount = computed(() => {
  const valid = new Set(materials.value.map((m) => m.id))
  let n = 0
  for (const id of completedMaterialIds.value) {
    if (valid.has(id)) n += 1
  }
  return n
})

// Tasks & submissions summary
const submissionMap = computed(() => {
  const map = new Map<string, (typeof submissions.value)[number]>()
  for (const s of submissions.value) map.set(s.task_id, s)
  return map
})

const submittedTasksCount = computed(
  () =>
    tasks.value.filter((t) => {
      const st = submissionMap.value.get(t.id)?.status
      return st === 'submitted' || st === 'graded'
    }).length,
)

const gradedTasksCount = computed(
  () => tasks.value.filter((t) => submissionMap.value.get(t.id)?.status === 'graded').length,
)

// Live attendance synced with TalentAttendancePage
const liveSessions = computed(() => {
  const store = readAttendanceState(auth.user?.id, batchId.value)
  return buildBatchLiveSessions(schedules.value, store, Boolean(selectedEntry.value?.isHistory))
})

const attendanceSummary = computed(() => computeAttendancePercent(liveSessions.value))
const openLiveSession = computed(
  () => liveSessions.value.find((s) => s.status === 'terbuka') ?? null,
)

// Priority items for "Fokus Minggu Ini"
const nextPendingTask = computed(() => {
  const draft = tasks.value.find((t) => submissionMap.value.get(t.id)?.status === 'draft')
  if (draft) return draft
  return tasks.value.find((t) => !submissionMap.value.has(t.id)) ?? null
})

const nextUnreadMaterial = computed(
  () => materials.value.find((m) => !completedMaterialIds.value.has(m.id)) ?? null,
)

const pinnedAnnouncement = computed(() => {
  const pinned = announcements.value.find((a) => a.is_pinned)
  return pinned ?? announcements.value[0] ?? null
})

const hasKtpAndCv = computed(() => {
  const hasKtp = documents.value.some((d) => d.doc_type === 'ktp')
  const hasCv = documents.value.some((d) => d.doc_type === 'cv')
  return hasKtp && hasCv
})

const overallProgressPercent = computed(() => {
  if (!selectedEntry.value || selectedEntry.value.isProgramLocked) return 0
  const totalItems = materials.value.length + tasks.value.length
  if (totalItems === 0) return activeBatchProgressPercent.value
  return Math.round(((completedMaterialCount.value + submittedTasksCount.value) / totalItems) * 100)
})

const primaryHeroAction = computed(() => {
  if (eligibleOpenBatch.value && selectedEntry.value?.isProgramLocked) {
    return {
      label: `Daftar ${eligibleOpenBatch.value.shortLabel}`,
      type: 'reenroll' as const,
      batchId: eligibleOpenBatch.value.batch.id,
    }
  }
  if (!selectedEntry.value?.application && selectedEntry.value?.canEnroll) {
    return {
      label: 'Lengkapi Onboarding',
      to: { name: 'talent-onboarding' },
    }
  }
  if (nextPendingTask.value && !selectedEntry.value?.isHistory) {
    const isDraft = submissionMap.value.get(nextPendingTask.value.id)?.status === 'draft'
    return {
      label: isDraft ? 'Lanjutkan Draf Tugas' : 'Lanjutkan Tugas Berikutnya',
      to: { name: 'talent-task-detail', params: { taskId: nextPendingTask.value.id } },
    }
  }
  if (nextUnreadMaterial.value && !selectedEntry.value?.isHistory) {
    return {
      label: 'Lanjut Pelajari Modul',
      to: { name: 'talent-curriculum' },
    }
  }
  return {
    label: 'Lihat Status & Tahapan',
    to: { name: 'talent-status' },
  }
})

function startEnroll(targetBatchId: string) {
  selectBatch(targetBatchId)
  if (masterProfile.value) {
    void router.push({ name: 'talent-reenroll', params: { batchId: targetBatchId } })
  } else {
    void router.push({ name: 'talent-onboarding' })
  }
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-dashboard-page">
    <!-- Loading State -->
    <div v-if="portalQuery.isPending.value" class="space-y-5">
      <div class="h-40 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-900" />
      <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div
          v-for="i in 4"
          :key="i"
          class="h-28 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-900"
        />
      </div>
    </div>

    <template v-else>
      <!-- LIGHT ARCHITECTURAL SKY-MINT HERO + ACTION STRIP -->
      <section
        class="relative overflow-hidden rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0F1D32] dark:via-[#102238] dark:to-[#0D252C]"
      >
        <div class="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div class="min-w-0 space-y-2">
            <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
              {{ selectedEntry?.batch.title || 'Bootcamp Zero to Project' }}
            </p>
            <h1
              class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white"
            >
              Selamat datang kembali, {{ displayName }}
            </h1>
            <p
              class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600 dark:text-slate-300"
            >
              <span
                v-if="selectedEntry?.application"
                class="font-semibold text-slate-800 dark:text-slate-100"
              >
                {{ roleInterestLabel(selectedEntry.application.role_interest) }}
              </span>
              <span v-if="selectedEntry?.application" aria-hidden="true">·</span>
              <span v-if="selectedEntry">
                Status:
                <strong class="text-slate-900 dark:text-white">{{
                  selectedEntry.badgeLabel
                }}</strong>
              </span>
              <span v-if="selectedEntry?.application" aria-hidden="true">·</span>
              <span v-if="selectedEntry?.application" class="tabular-nums">
                Komitmen {{ selectedEntry.application.weekly_hours }} jam/minggu
              </span>
            </p>
          </div>

          <div class="flex shrink-0 flex-wrap items-center gap-3">
            <button
              v-if="primaryHeroAction.type === 'reenroll'"
              type="button"
              data-testid="dashboard-hero-cta"
              class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#084260] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
              @click="startEnroll(primaryHeroAction.batchId)"
            >
              <span>{{ primaryHeroAction.label }}</span>
              <ArrowRight class="size-4" aria-hidden="true" />
            </button>
            <RouterLink
              v-else-if="primaryHeroAction.to"
              :to="primaryHeroAction.to"
              data-testid="dashboard-hero-cta"
              class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#084260] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
            >
              <span>{{ primaryHeroAction.label }}</span>
              <ArrowRight class="size-4" aria-hidden="true" />
            </RouterLink>
          </div>
        </div>
      </section>

      <!-- 4-COLUMN KPI GRID (WIDE DESKTOP) -->
      <section
        aria-label="Ringkasan progres bootcamp"
        data-testid="dashboard-kpi-grid"
        class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <RouterLink
          :to="{ name: 'talent-curriculum' }"
          class="group rounded-2xl border border-slate-200/80 bg-white p-5 transition duration-150 hover:border-sky-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-sky-800"
        >
          <div
            class="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400"
          >
            <span>Progres Modul</span>
            <BookOpen class="size-4 text-[#0284C7]" aria-hidden="true" />
          </div>
          <p class="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
            {{ completedMaterialCount
            }}<span class="text-base font-medium text-slate-400"> / {{ materials.length }}</span>
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {{
              materials.length > 0
                ? `${Math.round((completedMaterialCount / materials.length) * 100)}% selesai dipelajari`
                : 'Menunggu modul tayang'
            }}
          </p>
        </RouterLink>

        <RouterLink
          :to="{ name: 'talent-tasks' }"
          class="group rounded-2xl border border-slate-200/80 bg-white p-5 transition duration-150 hover:border-sky-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-sky-800"
        >
          <div
            class="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400"
          >
            <span>Tugas &amp; Asesmen</span>
            <ClipboardCheck class="size-4 text-[#0D7A70]" aria-hidden="true" />
          </div>
          <p class="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
            {{ submittedTasksCount
            }}<span class="text-base font-medium text-slate-400"> / {{ tasks.length }}</span>
          </p>
          <p class="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {{
              gradedTasksCount > 0
                ? `${gradedTasksCount} sudah dinilai mentor`
                : 'Terkumpul pada periode ini'
            }}
          </p>
        </RouterLink>

        <RouterLink
          :to="{ name: 'talent-attendance' }"
          class="group rounded-2xl border border-slate-200/80 bg-white p-5 transition duration-150 hover:border-sky-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-sky-800"
        >
          <div
            class="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400"
          >
            <span>Kehadiran Live</span>
            <Radio class="size-4 text-[#0A5378] dark:text-sky-400" aria-hidden="true" />
          </div>
          <p class="mt-2.5 text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
            {{ attendanceSummary.percent }}%
          </p>
          <p class="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {{ attendanceSummary.attendedCount }} dari {{ attendanceSummary.eligibleCount }} sesi ·
            Target minimal 80%
          </p>
        </RouterLink>

        <RouterLink
          :to="{ name: 'talent-status' }"
          class="group rounded-2xl border border-slate-200/80 bg-white p-5 transition duration-150 hover:border-sky-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-sky-800"
        >
          <div
            class="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400"
          >
            <span>Status Seleksi</span>
            <ShieldCheck class="size-4 text-[#0D7A70]" aria-hidden="true" />
          </div>
          <p class="mt-2.5 truncate text-xl font-bold text-slate-950 dark:text-white">
            {{ statusMeta?.label || selectedEntry?.badgeLabel || 'Terbuka' }}
          </p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {{ hasKtpAndCv ? 'Dokumen KTP & CV lengkap' : 'Lengkapi dokumen di Profil Master' }}
          </p>
        </RouterLink>
      </section>

      <!-- MAIN 2-COLUMN LAYOUT (8/4 DESKTOP) -->
      <div class="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <!-- LEFT COLUMN (8 COLS): FOKUS MINGGU INI -->
        <div class="min-w-0 space-y-6 xl:col-span-8">
          <!-- Locked Batch State -->
          <section
            v-if="selectedEntry?.isProgramLocked"
            class="rounded-2xl border border-dashed border-slate-300 bg-white p-6 dark:border-slate-700 dark:bg-slate-950"
          >
            <div class="flex items-start gap-4">
              <div
                class="grid size-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                <Lock class="size-5" aria-hidden="true" />
              </div>
              <div class="min-w-0 space-y-2">
                <h2 class="text-base font-bold text-slate-950 dark:text-white">
                  Akses Program {{ selectedEntry.shortLabel }} Belum Terbuka
                </h2>
                <p class="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Kurikulum, Jadwal Live, Tugas &amp; Proyek, Presensi, dan Forum khusus
                  {{ selectedEntry.shortLabel }} terbuka otomatis setelah Anda menyelesaikan
                  pendaftaran periode ini tanpa mengisi ulang Profil Master.
                </p>
                <button
                  type="button"
                  class="mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white transition hover:bg-[#084260]"
                  @click="startEnroll(selectedEntry.batch.id)"
                >
                  <span>Daftar {{ selectedEntry.shortLabel }} Sekarang</span>
                  <ArrowRight class="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>

          <!-- Fokus Minggu Ini Card -->
          <section
            v-else
            class="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
          >
            <div
              class="flex flex-wrap items-end justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800"
            >
              <div>
                <h2 class="text-base font-bold text-slate-950 dark:text-white">Fokus Minggu Ini</h2>
                <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Prioritas pengerjaan agar progres modul, presensi, dan kualitas QA tetap sesuai
                  jadwal.
                </p>
              </div>
              <div class="w-full sm:w-52">
                <div
                  class="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  <span>Progres Keseluruhan</span>
                  <span class="tabular-nums text-[#0A5378] dark:text-sky-300"
                    >{{ overallProgressPercent }}%</span
                  >
                </div>
                <div
                  class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                  role="progressbar"
                  :aria-valuenow="overallProgressPercent"
                  aria-valuemin="0"
                  aria-valuemax="100"
                >
                  <div
                    class="h-full rounded-full bg-gradient-to-r from-[#0A5378] to-[#0D7A70] transition-all duration-300"
                    :style="{ width: `${overallProgressPercent}%` }"
                  />
                </div>
              </div>
            </div>

            <div class="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80">
              <!-- Priority 1: Live Session Open for Check-In -->
              <div
                v-if="openLiveSession && !selectedEntry?.isHistory"
                class="flex flex-col justify-between gap-3 py-4 first:pt-1 sm:flex-row sm:items-center"
              >
                <div class="flex min-w-0 items-start gap-3.5">
                  <div
                    class="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-[#0D7A70] dark:bg-teal-950/60 dark:text-teal-300"
                  >
                    <Radio class="size-5" aria-hidden="true" />
                  </div>
                  <div class="min-w-0">
                    <p class="text-xs font-semibold text-[#0D7A70] dark:text-teal-300">
                      Presensi Sesi Live Dibuka · {{ openLiveSession.timeRange }}
                    </p>
                    <p class="mt-0.5 text-sm font-bold text-slate-950 dark:text-white">
                      {{ openLiveSession.sessionNumber }}: {{ openLiveSession.topic }}
                    </p>
                    <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Mentor: {{ openLiveSession.mentorName }} ({{ openLiveSession.mentorRole }})
                    </p>
                  </div>
                </div>
                <RouterLink
                  :to="{ name: 'talent-attendance' }"
                  class="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[#0D7A70] px-4 text-xs font-semibold text-white transition hover:bg-teal-800"
                >
                  Konfirmasi Hadir
                </RouterLink>
              </div>

              <!-- Priority 2: Nearest Pending/Draft Task -->
              <div
                v-if="nextPendingTask"
                class="flex flex-col justify-between gap-3 py-4 first:pt-1 sm:flex-row sm:items-center"
              >
                <div class="flex min-w-0 items-start gap-3.5">
                  <div
                    class="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-[#0A5378] dark:bg-sky-950/60 dark:text-sky-300"
                  >
                    <ClipboardCheck class="size-5" aria-hidden="true" />
                  </div>
                  <div class="min-w-0">
                    <p class="text-xs font-semibold text-[#0284C7] dark:text-sky-300">
                      {{
                        submissionMap.get(nextPendingTask.id)?.status === 'draft'
                          ? 'Draf Tersimpan'
                          : 'Tugas Prioritas'
                      }}
                      <span v-if="nextPendingTask.stage_label">
                        · {{ nextPendingTask.stage_label }}</span
                      >
                      <span v-if="nextPendingTask.due_at" class="tabular-nums">
                        · Tenggat {{ formatDateShortWib(nextPendingTask.due_at) }}
                      </span>
                    </p>
                    <p class="mt-0.5 text-sm font-bold text-slate-950 dark:text-white">
                      {{ nextPendingTask.title }}
                    </p>
                    <p class="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      Bobot {{ nextPendingTask.weight_percent }}% · Periksa checklist kriteria QA
                      sebelum mengirim
                    </p>
                  </div>
                </div>
                <RouterLink
                  :to="{ name: 'talent-task-detail', params: { taskId: nextPendingTask.id } }"
                  class="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260]"
                >
                  Buka Tugas
                </RouterLink>
              </div>

              <!-- Priority 3: Next Unread Module -->
              <div
                v-if="nextUnreadMaterial"
                class="flex flex-col justify-between gap-3 py-4 first:pt-1 sm:flex-row sm:items-center"
              >
                <div class="flex min-w-0 items-start gap-3.5">
                  <div
                    class="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <BookOpen class="size-5" aria-hidden="true" />
                  </div>
                  <div class="min-w-0">
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Modul Berikutnya · {{ nextUnreadMaterial.week_label }}
                      <span v-if="nextUnreadMaterial.duration_label">
                        · {{ nextUnreadMaterial.duration_label }}</span
                      >
                    </p>
                    <p class="mt-0.5 text-sm font-bold text-slate-950 dark:text-white">
                      {{ nextUnreadMaterial.title }}
                    </p>
                    <p class="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                      {{ nextUnreadMaterial.description }}
                    </p>
                  </div>
                </div>
                <RouterLink
                  :to="{ name: 'talent-curriculum' }"
                  class="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  Pelajari Modul
                </RouterLink>
              </div>

              <!-- Priority 4: Document Completeness Check -->
              <div
                v-if="!hasKtpAndCv && !selectedEntry?.isHistory"
                class="flex flex-col justify-between gap-3 py-4 last:pb-1 sm:flex-row sm:items-center"
              >
                <div class="flex min-w-0 items-start gap-3.5">
                  <div
                    class="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                  >
                    <UserRound class="size-5" aria-hidden="true" />
                  </div>
                  <div class="min-w-0">
                    <p class="text-xs font-semibold text-amber-800 dark:text-amber-300">
                      Verifikasi Profil Master
                    </p>
                    <p class="mt-0.5 text-sm font-bold text-slate-950 dark:text-white">
                      Lengkapi dokumen KTP dan CV pada Profil Talent
                    </p>
                    <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Dokumen diverifikasi satu kali dan berlaku untuk seluruh periode batch serta
                      kontrak proyek.
                    </p>
                  </div>
                </div>
                <RouterLink
                  :to="{ name: 'talent-profile' }"
                  class="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  Unggah Dokumen
                </RouterLink>
              </div>

              <!-- All caught up state -->
              <div
                v-if="!openLiveSession && !nextPendingTask && !nextUnreadMaterial && hasKtpAndCv"
                class="flex items-center gap-3 py-4 text-sm text-slate-600 dark:text-slate-300"
              >
                <CheckCircle2 class="size-5 shrink-0 text-[#0D7A70]" aria-hidden="true" />
                <span>
                  Seluruh target modul, dokumen, dan tugas yang tayang saat ini sudah Anda lengkapi.
                </span>
              </div>
            </div>
          </section>

          <!-- Quick Navigation Strip -->
          <section class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <RouterLink
              :to="{ name: 'talent-schedule' }"
              class="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:border-sky-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-sky-800"
            >
              <CalendarClock class="mt-0.5 size-5 shrink-0 text-[#0284C7]" aria-hidden="true" />
              <div class="min-w-0">
                <p class="text-sm font-bold text-slate-950 dark:text-white">
                  Jadwal &amp; Timeline
                </p>
                <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {{ schedules.length }} fase periode pada Bagan Gantt
                </p>
              </div>
            </RouterLink>

            <RouterLink
              :to="{ name: 'talent-status' }"
              class="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:border-sky-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-sky-800"
            >
              <Clock
                class="mt-0.5 size-5 shrink-0 text-[#0A5378] dark:text-sky-400"
                aria-hidden="true"
              />
              <div class="min-w-0">
                <p class="text-sm font-bold text-slate-950 dark:text-white">Roadmap 5 Tahap</p>
                <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Cek kelengkapan tiap tahap seleksi
                </p>
              </div>
            </RouterLink>

            <RouterLink
              :to="{ name: 'talent-forum' }"
              class="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:border-sky-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-sky-800"
            >
              <Megaphone class="mt-0.5 size-5 shrink-0 text-[#0D7A70]" aria-hidden="true" />
              <div class="min-w-0">
                <p class="text-sm font-bold text-slate-950 dark:text-white">
                  Forum &amp; Pengumuman
                </p>
                <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Diskusi teknis, QA, dan info mentor
                </p>
              </div>
            </RouterLink>
          </section>
        </div>

        <!-- RIGHT COLUMN (4 COLS): MULTI-BATCH STATUS + PINNED ANNOUNCEMENT + MASTER PROFILE -->
        <aside class="min-w-0 space-y-5 xl:col-span-4">
          <!-- Multi-Batch & Quick Re-Enroll Card -->
          <section
            data-testid="dashboard-multibatch-card"
            class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
          >
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-slate-950 dark:text-white">Status Multi-Batch</h2>
              <RouterLink
                :to="{ name: 'talent-history' }"
                class="text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-300"
              >
                Riwayat &amp; Evaluasi
              </RouterLink>
            </div>

            <!-- Open Batch Quick Re-Enroll -->
            <div
              v-if="eligibleOpenBatch"
              data-testid="dashboard-open-batch-banner"
              class="mt-3.5 rounded-xl border border-sky-200/80 bg-[#F0F9FF] p-4 dark:border-sky-900/60 dark:bg-sky-950/30"
            >
              <p class="text-xs font-bold text-[#0A5378] dark:text-sky-300">
                Pendaftaran Periode Baru Dibuka
              </p>
              <p class="mt-1 text-sm font-bold text-slate-950 dark:text-white">
                {{ eligibleOpenBatch.batch.title }}
              </p>
              <p class="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {{
                  masterProfile
                    ? 'Profil Master dan dokumen Anda dipakai ulang otomatis tanpa registrasi dari awal.'
                    : 'Selesaikan onboarding singkat untuk masuk seleksi periode ini.'
                }}
              </p>
              <button
                type="button"
                class="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260]"
                @click="startEnroll(eligibleOpenBatch.batch.id)"
              >
                <span>Daftar {{ eligibleOpenBatch.shortLabel }} (1-Klik)</span>
                <ArrowRight class="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <!-- Archived / Past Batch Summary -->
            <div v-if="historyEntries.length > 0" class="mt-3.5 space-y-2.5">
              <div
                v-for="item in historyEntries"
                :key="item.batch.id"
                class="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <p class="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {{ item.shortLabel }} · {{ item.badgeLabel }}
                    </p>
                    <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Arsip permanen read-only &amp; catatan evaluasi mentor
                    </p>
                  </div>
                  <History class="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                </div>
                <RouterLink
                  :to="{ name: 'talent-history' }"
                  class="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-300"
                  @click="selectBatch(item.batch.id)"
                >
                  <span>Buka evaluasi periode</span>
                  <ArrowRight class="size-3" aria-hidden="true" />
                </RouterLink>
              </div>
            </div>

            <p
              v-if="!eligibleOpenBatch && historyEntries.length === 0"
              class="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300"
            >
              Riwayat evaluasi setiap periode tersimpan permanen. Jika periode baru dibuka, Anda
              cukup mengonfirmasi kesiapan tanpa mengisi ulang data profil dasar.
            </p>
          </section>

          <!-- Pinned Announcement Shortcut -->
          <section
            class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
          >
            <div class="flex items-center justify-between gap-2">
              <div
                class="flex items-center gap-1.5 text-sm font-bold text-slate-950 dark:text-white"
              >
                <Megaphone class="size-4 text-[#0D7A70]" aria-hidden="true" />
                <span>Pengumuman Disematkan</span>
              </div>
              <RouterLink
                :to="{ name: 'talent-forum' }"
                class="text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-300"
              >
                Buka Feed
              </RouterLink>
            </div>

            <div
              v-if="pinnedAnnouncement"
              class="mt-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <p class="text-[11px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                Mentor · {{ formatDateShort(pinnedAnnouncement.created_at) }}
              </p>
              <p class="mt-1 text-sm font-bold leading-snug text-slate-950 dark:text-white">
                {{ pinnedAnnouncement.title }}
              </p>
              <p
                class="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300"
              >
                {{ pinnedAnnouncement.body }}
              </p>
            </div>
            <p v-else class="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Belum ada pengumuman yang disematkan pada periode ini.
            </p>
          </section>

          <!-- Compact Global Master Profile Card -->
          <section
            v-if="masterProfile"
            class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
          >
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-sm font-bold text-slate-950 dark:text-white">Profil Master Global</h2>
              <span class="text-[11px] font-semibold text-[#0D7A70] dark:text-teal-300">
                Dipakai Lintas Batch
              </span>
            </div>
            <div class="mt-3 space-y-2.5 text-xs">
              <div class="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
                <UserRound class="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span class="truncate font-semibold">{{ masterProfile.full_name }}</span>
                <span class="text-slate-400">·</span>
                <span class="truncate text-slate-500 dark:text-slate-400">{{
                  masterProfile.city
                }}</span>
              </div>
              <div class="flex items-center gap-2.5 text-slate-700 dark:text-slate-200">
                <Wallet class="size-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span class="font-semibold tabular-nums">
                  {{
                    formatExpectedRate(
                      masterProfile.expected_rate_amount,
                      masterProfile.expected_rate_unit,
                    )
                  }}
                </span>
              </div>
            </div>
            <div class="mt-4 grid grid-cols-2 gap-2">
              <RouterLink
                :to="{ name: 'talent-profile' }"
                class="inline-flex min-h-9 items-center justify-center rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                Profil &amp; Dokumen
              </RouterLink>
              <RouterLink
                :to="{ name: 'talent-rate' }"
                class="inline-flex min-h-9 items-center justify-center rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                Atur Rate
              </RouterLink>
            </div>
          </section>
        </aside>
      </div>
    </template>
  </div>
</template>
