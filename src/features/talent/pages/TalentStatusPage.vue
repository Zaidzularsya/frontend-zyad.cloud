<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Edit3,
  FileCheck2,
  FolderKanban,
  Lock,
  UserRound,
} from 'lucide-vue-next'

import { useAuthStore } from '@/stores/auth.store'

import { useMyBatchContentQuery, useMyTalentDocumentsQuery } from '../api/talent.queries'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import { APPLICATION_STATUS_META } from '../constants'
import {
  backgroundLabel,
  formatDateShort,
  formatDateTime,
  formatExpectedRate,
  roleInterestLabel,
} from '../utils/format'
import {
  buildBatchLiveSessions,
  computeAttendancePercent,
  readAttendanceState,
  readCompletedMaterialIds,
} from '../utils/talent-local-state'

type StageId = 1 | 2 | 3 | 4 | 5
type StageStatus = 'done' | 'current' | 'upcoming'

interface RoadmapStage {
  id: StageId
  code: string
  title: string
  shortSubtitle: string
  icon: unknown
  status: StageStatus
  fulfilled: string[]
  nextSteps: string[]
  primaryCta: { label: string; to: { name: string } }
  secondaryCta?: { label: string; to: { name: string } }
}

const router = useRouter()
const auth = useAuthStore()
const { portalQuery, selectedEntry, masterProfile, selectBatch } = useTalentBatchContext()

const batchId = computed(() => selectedEntry.value?.batch.id ?? '')
const application = computed(() => selectedEntry.value?.application ?? null)
const batchContentQuery = useMyBatchContentQuery(() => batchId.value)
const documentsQuery = useMyTalentDocumentsQuery()

const materials = computed(() => batchContentQuery.data.value?.materials ?? [])
const tasks = computed(() => batchContentQuery.data.value?.tasks ?? [])
const submissions = computed(() => batchContentQuery.data.value?.submissions ?? [])
const schedules = computed(() => batchContentQuery.data.value?.schedules ?? [])
const documents = computed(() => documentsQuery.data.value ?? [])

const statusMeta = computed(() =>
  application.value ? APPLICATION_STATUS_META[application.value.status] : null,
)

const hasKtp = computed(() => documents.value.some((d) => d.doc_type === 'ktp'))
const hasCv = computed(() => documents.value.some((d) => d.doc_type === 'cv'))
const hasCert = computed(() => documents.value.some((d) => d.doc_type === 'certificate'))

const completedMaterialIds = computed(() => readCompletedMaterialIds(auth.user?.id, batchId.value))
const completedMaterialCount = computed(() => {
  const valid = new Set(materials.value.map((m) => m.id))
  let count = 0
  for (const id of completedMaterialIds.value) {
    if (valid.has(id)) count += 1
  }
  return count
})

const liveSessions = computed(() => {
  const store = readAttendanceState(auth.user?.id, batchId.value)
  return buildBatchLiveSessions(schedules.value, store, Boolean(selectedEntry.value?.isHistory))
})
const attendance = computed(() => computeAttendancePercent(liveSessions.value))

const submittedTasksCount = computed(
  () => submissions.value.filter((s) => s.status === 'submitted' || s.status === 'graded').length,
)
const gradedSubmissions = computed(() =>
  submissions.value.filter((s) => s.status === 'graded' && typeof s.score === 'number'),
)
const avgQaScore = computed(() => {
  if (gradedSubmissions.value.length === 0) return null
  const total = gradedSubmissions.value.reduce((acc, s) => acc + (s.score ?? 0), 0)
  return Math.round(total / gradedSubmissions.value.length)
})

const stages = computed<RoadmapStage[]>(() => {
  const app = application.value
  const hasApp = Boolean(app)
  const docsReady = hasKtp.value && hasCv.value
  const learningDone =
    materials.value.length > 0 &&
    completedMaterialCount.value >= materials.value.length &&
    attendance.value.percent >= 80
  const tasksDone = tasks.value.length > 0 && submittedTasksCount.value >= tasks.value.length
  const isAccepted = app?.status === 'accepted'

  const s1Status: StageStatus = hasApp ? 'done' : 'current'
  const s2Status: StageStatus = !hasApp ? 'upcoming' : docsReady ? 'done' : 'current'
  const s3Status: StageStatus = !hasApp
    ? 'upcoming'
    : learningDone
      ? 'done'
      : docsReady || app?.status === 'invited' || isAccepted
        ? 'current'
        : 'upcoming'
  const s4Status: StageStatus = !hasApp
    ? 'upcoming'
    : tasksDone && gradedSubmissions.value.length > 0
      ? 'done'
      : s3Status === 'done' || submittedTasksCount.value > 0 || isAccepted
        ? 'current'
        : 'upcoming'
  const s5Status: StageStatus = isAccepted && tasksDone ? 'current' : 'upcoming'

  return [
    {
      id: 1,
      code: '01',
      title: 'Registrasi & Profil Master',
      shortSubtitle: 'Identitas, peran & ekspektasi rate',
      icon: UserRound,
      status: s1Status,
      fulfilled: hasApp
        ? [
            `Formulir onboarding tercatat atas nama ${app?.full_name} (${app?.city}).`,
            `Pilihan fokus peran: ${roleInterestLabel(app!.role_interest)} dengan komitmen ${app!.weekly_hours} jam/minggu.`,
            `Harapan rate freelance privat tercatat (${formatExpectedRate(app!.expected_rate_amount, app!.expected_rate_unit)}).`,
          ]
        : ['Akun Google Anda sudah aktif dan siap melanjutkan pendaftaran batch.'],
      nextSteps: hasApp
        ? ['Perbarui data diri atau ekspektasi rate kapan saja bila ada perubahan ketersediaan.']
        : [
            'Lengkapi formulir 4 langkah onboarding (Identitas, Kesiapan, Rate Freelance, Persetujuan).',
            'Data profil master akan dipakai ulang otomatis untuk periode batch berikutnya.',
          ],
      primaryCta: hasApp
        ? { label: 'Edit Profil Master', to: { name: 'talent-profile' } }
        : { label: 'Isi Formulir Onboarding', to: { name: 'talent-onboarding' } },
      secondaryCta: hasApp
        ? { label: 'Atur Harapan Rate', to: { name: 'talent-rate' } }
        : undefined,
    },
    {
      id: 2,
      code: '02',
      title: 'Verifikasi Dokumen (KTP/CV)',
      shortSubtitle: 'Kelengkapan berkas verifikasi',
      icon: FileCheck2,
      status: s2Status,
      fulfilled: [
        ...(hasKtp.value ? ['Dokumen KTP / identitas diri sudah terunggah.'] : []),
        ...(hasCv.value ? ['Dokumen CV / Resume terbaru sudah terunggah.'] : []),
        ...(hasCert.value ? ['Sertifikat pendukung tambahan sudah tersimpan.'] : []),
      ],
      nextSteps: [
        ...(!hasKtp.value
          ? ['Unggah foto/scan KTP yang jelas (tersimpan privat untuk verifikasi kontrak).']
          : []),
        ...(!hasCv.value ? ['Unggah CV / Resume dalam format PDF maksimal 5 MB.'] : []),
        ...(docsReady
          ? ['Seluruh dokumen wajib sudah terunggah dan menunggu peninjauan admin.']
          : []),
      ],
      primaryCta: {
        label: docsReady ? 'Kelola Dokumen' : 'Unggah KTP & CV Sekarang',
        to: { name: 'talent-profile' },
      },
    },
    {
      id: 3,
      code: '03',
      title: 'Pembelajaran Modul & Presensi',
      shortSubtitle: `${completedMaterialCount.value}/${materials.value.length} modul · ${attendance.value.percent}% hadir`,
      icon: BookOpen,
      status: s3Status,
      fulfilled: [
        ...(completedMaterialCount.value > 0
          ? [
              `${completedMaterialCount.value} dari ${materials.value.length} modul kurikulum telah ditandai selesai.`,
            ]
          : []),
        ...(attendance.value.attendedCount > 0
          ? [
              `Kehadiran sesi live tercatat ${attendance.value.percent}% (${attendance.value.attendedCount}/${attendance.value.eligibleCount} sesi).`,
            ]
          : []),
      ],
      nextSteps: [
        ...(completedMaterialCount.value < materials.value.length
          ? [
              `Selesaikan sisa ${materials.value.length - completedMaterialCount.value} modul materi PDF dan video.`,
            ]
          : []),
        'Jaga kehadiran sesi live minimal 80% dan catat presensi setiap sesi berlangsung.',
      ],
      primaryCta: { label: 'Buka Kurikulum & Materi', to: { name: 'talent-curriculum' } },
      secondaryCta: { label: 'Cek Presensi Live', to: { name: 'talent-attendance' } },
    },
    {
      id: 4,
      code: '04',
      title: 'Tugas Praktik & Asesmen QA',
      shortSubtitle: `${submittedTasksCount.value}/${tasks.value.length} tugas terkumpul`,
      icon: ClipboardCheck,
      status: s4Status,
      fulfilled: [
        ...(submittedTasksCount.value > 0
          ? [
              `${submittedTasksCount.value} dari ${tasks.value.length} item tugas/kuesioner telah dikumpulkan.`,
            ]
          : []),
        ...(avgQaScore.value !== null
          ? [
              `Rata-rata nilai QA sementara dari mentor: ${avgQaScore.value} (${gradedSubmissions.value.length} item dinilai).`,
            ]
          : []),
      ],
      nextSteps: [
        ...(submittedTasksCount.value < tasks.value.length
          ? [
              `Kumpulkan ${tasks.value.length - submittedTasksCount.value} tugas/kuesioner yang masih tersisa sebelum tenggat.`,
            ]
          : []),
        'Pastikan seluruh poin checklist Kriteria QA terverifikasi mandiri sebelum mengirim hasil kerja.',
      ],
      primaryCta: { label: 'Buka Tugas & Proyek', to: { name: 'talent-tasks' } },
    },
    {
      id: 5,
      code: '05',
      title: 'Penetapan Talent Pool & Proyek Internal',
      shortSubtitle: 'Kelayakan proyek & kompensasi QA',
      icon: Award,
      status: s5Status,
      fulfilled: isAccepted ? ['Status seleksi Anda diterima pada periode ini.'] : [],
      nextSteps: [
        'Peserta yang lolos asesmen praktik berkesempatan mengerjakan proyek internal pertama sesuai peran Solution Engineer (SA & Builder) atau QA (Quality Assurance).',
        'Kompensasi proyek berlaku untuk hasil kerja yang memperoleh nilai QA baik dan benar-benar dapat digunakan.',
        'Jika belum lolos pada periode ini, catatan evaluasi tersimpan di Riwayat Batch untuk memudahkan pendaftaran batch berikutnya.',
      ],
      primaryCta: { label: 'Lihat Riwayat & Evaluasi', to: { name: 'talent-history' } },
      secondaryCta: { label: 'Lihat Jadwal & Timeline', to: { name: 'talent-schedule' } },
    },
  ]
})

const defaultActiveStage = computed<StageId>(() => {
  const current = stages.value.find((s) => s.status === 'current')
  return current ? current.id : 1
})

const activeStageId = ref<StageId>(1)

watch(
  defaultActiveStage,
  (next) => {
    activeStageId.value = next
  },
  { immediate: true },
)

const activeStage = computed(
  () => stages.value.find((s) => s.id === activeStageId.value) ?? stages.value[0]!,
)

const completedStageCount = computed(() => stages.value.filter((s) => s.status === 'done').length)

function statusLabel(st: StageStatus): string {
  if (st === 'done') return 'Selesai'
  if (st === 'current') return 'Sedang Berjalan'
  return 'Menunggu'
}

function handleEnrollNewBatch() {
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
  <div class="w-full space-y-6 pb-14" data-testid="talent-status-page">
    <div
      v-if="portalQuery.isPending.value"
      class="h-44 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-900"
    />

    <template v-else>
      <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
      <section
        class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0F1D32] dark:via-[#102238] dark:to-[#0D252C]"
      >
        <div class="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div class="min-w-0 space-y-2">
            <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
              {{ selectedEntry?.batch.title || 'Bootcamp Zero to Project' }}
            </p>
            <h1
              class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white"
            >
              Status &amp; Tahapan Seleksi
            </h1>
            <p class="text-sm text-slate-600 dark:text-slate-300">
              Pantau checklist 5 tahap seleksi dari pendaftaran hingga penetapan Talent Pool dan
              proyek internal pertama.
            </p>
          </div>

          <div
            class="flex shrink-0 flex-col gap-1 rounded-2xl border border-sky-200/70 bg-white/90 px-5 py-3.5 sm:min-w-56 dark:border-slate-700/80 dark:bg-slate-900/80"
          >
            <div
              class="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400"
            >
              <span>Progres Roadmap</span>
              <span class="font-bold text-[#0A5378] tabular-nums dark:text-sky-300">
                {{ completedStageCount }} / 5 tahap
              </span>
            </div>
            <p class="text-base font-bold text-slate-950 dark:text-white">
              {{ statusMeta?.label || selectedEntry?.badgeLabel || 'Onboarding Belum Diisi' }}
            </p>
          </div>
        </div>
      </section>

      <!-- CONDITIONAL ONBOARDING JUMBOTRON WHEN NOT YET REGISTERED -->
      <section
        v-if="!application"
        data-testid="onboarding-cta-jumbotron"
        class="rounded-2xl border border-sky-200 bg-white p-6 shadow-2xs sm:p-7 dark:border-sky-900/60 dark:bg-slate-950"
      >
        <div class="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div class="max-w-2xl space-y-2">
            <p class="text-xs font-bold tracking-wide text-[#0284C7] uppercase dark:text-sky-300">
              Langkah Awal Peserta Bootcamp
            </p>
            <h2 class="text-xl font-bold text-slate-950 dark:text-white">
              Lengkapi Data Onboarding Talent Sekarang
            </h2>
            <p class="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Anda belum menyelesaikan formulir pendaftaran untuk
              <strong>{{ selectedEntry?.batch.title || 'periode aktif' }}</strong
              >. Lengkapi identitas, pilihan peran (Solution Engineer atau QA), kesiapan perangkat,
              dan harapan rate freelance agar pendaftaran segera diverifikasi.
            </p>
          </div>
          <button
            v-if="selectedEntry?.isProgramLocked"
            type="button"
            class="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white transition hover:bg-[#084260]"
            @click="handleEnrollNewBatch"
          >
            <span>Daftar {{ selectedEntry.shortLabel }}</span>
            <ArrowRight class="size-4" aria-hidden="true" />
          </button>
          <RouterLink
            v-else
            :to="{ name: 'talent-onboarding' }"
            class="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white transition hover:bg-[#084260]"
          >
            <span>Isi Formulir Onboarding</span>
            <ArrowRight class="size-4" aria-hidden="true" />
          </RouterLink>
        </div>
      </section>

      <!-- INTERACTIVE 5-STAGE ROADMAP (HORIZONTAL DESKTOP, VERTICAL MOBILE) -->
      <section
        aria-label="Roadmap 5 tahap seleksi bootcamp"
        data-testid="status-roadmap"
        class="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-950"
      >
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-slate-950 dark:text-white">
            Peta 5 Tahap Seleksi (Pilih tahap untuk melihat checklist detail)
          </h2>
          <span class="text-xs text-slate-500 dark:text-slate-400">
            Tahap aktif: {{ activeStage.code }} · {{ activeStage.title }}
          </span>
        </div>

        <div class="grid grid-cols-1 gap-3 lg:grid-cols-5">
          <button
            v-for="stage in stages"
            :key="stage.id"
            type="button"
            :data-testid="`roadmap-stage-${stage.id}`"
            :aria-pressed="activeStageId === stage.id"
            class="group flex flex-col justify-between rounded-2xl border p-4 text-left transition duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
            :class="
              activeStageId === stage.id
                ? 'border-[#0A5378] bg-[#F0F9FF]/80 ring-1 ring-[#0A5378]/20 dark:border-sky-500 dark:bg-sky-950/40 dark:ring-sky-500/30'
                : 'border-slate-200/80 bg-slate-50/50 hover:border-sky-300 hover:bg-white dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-sky-800 dark:hover:bg-slate-900'
            "
            @click="activeStageId = stage.id"
          >
            <div class="flex items-center justify-between gap-2">
              <span
                class="grid size-7 place-items-center rounded-lg text-xs font-bold tabular-nums"
                :class="
                  stage.status === 'done'
                    ? 'bg-[#0D7A70] text-white'
                    : stage.status === 'current'
                      ? 'bg-[#0A5378] text-white dark:bg-sky-600'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                "
              >
                <Check v-if="stage.status === 'done'" class="size-4" aria-hidden="true" />
                <span v-else>{{ stage.code }}</span>
              </span>
              <span
                class="text-[11px] font-semibold"
                :class="
                  stage.status === 'done'
                    ? 'text-[#0D7A70] dark:text-teal-300'
                    : stage.status === 'current'
                      ? 'text-[#0284C7] dark:text-sky-300'
                      : 'text-slate-500 dark:text-slate-400'
                "
              >
                {{ statusLabel(stage.status) }}
              </span>
            </div>

            <div class="mt-3">
              <p class="text-sm font-bold leading-snug text-slate-950 dark:text-white">
                {{ stage.title }}
              </p>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {{ stage.shortSubtitle }}
              </p>
            </div>
          </button>
        </div>

        <!-- ACTIVE STAGE ACTIONABLE CHECKLIST DETAIL -->
        <div
          data-testid="active-stage-detail"
          class="mt-6 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900/50"
        >
          <div
            class="flex flex-col justify-between gap-4 border-b border-slate-200/70 pb-4 sm:flex-row sm:items-center dark:border-slate-800"
          >
            <div class="flex items-start gap-3">
              <div
                class="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-[#0A5378] ring-1 ring-slate-200/80 dark:bg-slate-950 dark:text-sky-300 dark:ring-slate-700"
              >
                <component :is="activeStage.icon" class="size-5" aria-hidden="true" />
              </div>
              <div>
                <p class="text-xs font-semibold text-[#0284C7] dark:text-sky-300">
                  Tahap {{ activeStage.code }} · {{ statusLabel(activeStage.status) }}
                </p>
                <h3 class="mt-0.5 text-lg font-bold text-slate-950 dark:text-white">
                  {{ activeStage.title }}
                </h3>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <RouterLink
                v-if="activeStage.secondaryCta"
                :to="activeStage.secondaryCta.to"
                class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <span>{{ activeStage.secondaryCta.label }}</span>
              </RouterLink>
              <RouterLink
                :to="activeStage.primaryCta.to"
                class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260]"
              >
                <span>{{ activeStage.primaryCta.label }}</span>
                <ArrowRight class="size-3.5" aria-hidden="true" />
              </RouterLink>
            </div>
          </div>

          <div class="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
            <!-- Fulfilled Checklist -->
            <div
              class="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"
            >
              <p
                class="text-xs font-bold tracking-wide text-[#0D7A70] uppercase dark:text-teal-300"
              >
                Sudah Terpenuhi
              </p>
              <ul
                v-if="activeStage.fulfilled.length > 0"
                class="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-200"
              >
                <li
                  v-for="(item, idx) in activeStage.fulfilled"
                  :key="`ful-${idx}`"
                  class="flex items-start gap-2.5"
                >
                  <CheckCircle2 class="mt-0.5 size-4 shrink-0 text-[#0D7A70]" aria-hidden="true" />
                  <span class="leading-relaxed">{{ item }}</span>
                </li>
              </ul>
              <p v-else class="mt-3 text-sm text-slate-500 dark:text-slate-400">
                Belum ada pencapaian pada tahap ini. Ikuti langkah berikutnya di sebelah kanan.
              </p>
            </div>

            <!-- Next Steps Checklist -->
            <div
              class="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"
            >
              <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
                Langkah Berikutnya
              </p>
              <ul class="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
                <li
                  v-for="(item, idx) in activeStage.nextSteps"
                  :key="`next-${idx}`"
                  class="flex items-start gap-2.5"
                >
                  <Circle class="mt-0.5 size-4 shrink-0 text-[#0284C7]" aria-hidden="true" />
                  <span class="leading-relaxed">{{ item }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <!-- APPLICANT REGISTRATION SNAPSHOT (WHEN REGISTERED) -->
      <section
        v-if="application"
        class="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
      >
        <div
          class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800"
        >
          <div>
            <p class="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Ringkasan Data Pendaftar
            </p>
            <h2 class="mt-0.5 text-lg font-bold text-slate-950 dark:text-white">
              {{ application.full_name }}
            </h2>
            <p class="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
              Terdaftar {{ formatDateTime(application.created_at) }} · {{ application.email }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <RouterLink
              :to="{ name: 'talent-onboarding' }"
              class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <Edit3 class="size-3.5" aria-hidden="true" />
              <span>Edit Data Onboarding</span>
            </RouterLink>
            <RouterLink
              :to="{ name: 'talent-profile' }"
              class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260]"
            >
              <span>Kelola Dokumen (KTP / CV)</span>
              <ArrowRight class="size-3.5" aria-hidden="true" />
            </RouterLink>
          </div>
        </div>

        <dl class="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div class="rounded-xl bg-slate-50/80 p-3.5 dark:bg-slate-900/60">
            <dt class="text-xs text-slate-500 dark:text-slate-400">WhatsApp &amp; Domisili</dt>
            <dd class="mt-1 font-semibold text-slate-900 tabular-nums dark:text-white">
              {{ application.whatsapp }} · {{ application.city }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50/80 p-3.5 dark:bg-slate-900/60">
            <dt class="text-xs text-slate-500 dark:text-slate-400">
              Fokus Peran &amp; Latar Belakang
            </dt>
            <dd class="mt-1 font-semibold text-slate-900 dark:text-white">
              {{ roleInterestLabel(application.role_interest) }} ·
              {{ backgroundLabel(application.background) }}
            </dd>
          </div>
          <div class="rounded-xl bg-slate-50/80 p-3.5 dark:bg-slate-900/60">
            <dt class="text-xs text-slate-500 dark:text-slate-400">
              Harapan Rate Freelance (Privat)
            </dt>
            <dd class="mt-1 font-semibold text-[#0D7A70] tabular-nums dark:text-teal-300">
              {{
                formatExpectedRate(application.expected_rate_amount, application.expected_rate_unit)
              }}
            </dd>
          </div>
        </dl>

        <div
          v-if="selectedEntry?.isHistory"
          class="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
        >
          <Lock class="size-4 shrink-0" aria-hidden="true" />
          <span>
            Periode {{ selectedEntry.shortLabel }} tersimpan dalam mode arsip baca-saja sejak
            {{ formatDateShort(application.updated_at) }}.
          </span>
        </div>

        <div
          v-else
          class="mt-4 flex items-start gap-2.5 rounded-xl border border-teal-200/70 bg-teal-50/40 px-4 py-3 text-xs text-slate-700 dark:border-teal-900/50 dark:bg-teal-950/20 dark:text-slate-300"
        >
          <FolderKanban class="mt-0.5 size-4 shrink-0 text-[#0D7A70]" aria-hidden="true" />
          <span>
            <strong class="text-slate-900 dark:text-white">Standar Proyek Internal:</strong>
            Peserta yang lulus asesmen akan diarahkan ke proyek internal pertama. Kompensasi berlaku
            untuk hasil proyek yang mendapat nilai QA baik dan benar-benar dapat digunakan.
          </span>
        </div>
      </section>
    </template>
  </div>
</template>
