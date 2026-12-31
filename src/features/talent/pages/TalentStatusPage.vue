<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { ArrowRight, Check, CheckCircle2, Circle, Edit3, Lock } from 'lucide-vue-next'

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
import { participantStages, STAGE_STATE_LABEL } from '../utils/participant-stages'
import { summarizeTasks } from '../utils/batch-progress'
import { readCompletedMaterialIds } from '../utils/talent-local-state'

interface ProgressItem {
  id: string
  done: boolean
  title: string
  detail: string
  cta: string
  route: string
}

const router = useRouter()
const auth = useAuthStore()
const { contentBatchId, portalQuery, selectedEntry, masterProfile, selectBatch, access } =
  useTalentBatchContext()

const batchId = computed(() => selectedEntry.value?.batch.id ?? '')
const application = computed(() => selectedEntry.value?.application ?? null)
const batchContentQuery = useMyBatchContentQuery(() => contentBatchId.value)
const documentsQuery = useMyTalentDocumentsQuery()

const materials = computed(() => batchContentQuery.data.value?.materials ?? [])
const tasks = computed(() => batchContentQuery.data.value?.tasks ?? [])
const submissions = computed(() => batchContentQuery.data.value?.submissions ?? [])
const documents = computed(() => documentsQuery.data.value ?? [])

const statusMeta = computed(() =>
  application.value ? APPLICATION_STATUS_META[application.value.status] : null,
)

const hasKtp = computed(() => documents.value.some((d) => d.doc_type === 'ktp'))
const hasCv = computed(() => documents.value.some((d) => d.doc_type === 'cv'))

const completedMaterialIds = computed(() => readCompletedMaterialIds(auth.user?.id, batchId.value))
const completedMaterialCount = computed(() => {
  const valid = new Set(materials.value.map((m) => m.id))
  let count = 0
  for (const id of completedMaterialIds.value) {
    if (valid.has(id)) count += 1
  }
  return count
})

const stages = computed(() => participantStages(application.value?.status ?? null))
const taskSummary = computed(() => summarizeTasks(tasks.value, submissions.value))

// Kelengkapan di dalam tahap. Menyelesaikan daftar ini tidak mengubah status: status diputuskan admin.
const progressItems = computed<ProgressItem[]>(() => {
  const items: ProgressItem[] = []
  const missing = [!hasKtp.value && 'KTP', !hasCv.value && 'CV'].filter(Boolean)
  items.push({
    id: 'documents',
    done: missing.length === 0,
    title: 'Dokumen',
    detail: missing.length ? `Belum diunggah: ${missing.join(' dan ')}.` : 'KTP dan CV lengkap.',
    cta: missing.length ? 'Unggah dokumen' : 'Lihat dokumen',
    route: 'talent-profile',
  })
  if (access.value.material_phases.length > 0) {
    const all = materials.value.length
    items.push({
      id: 'materials',
      done: all > 0 && completedMaterialCount.value >= all,
      title: 'Materi',
      detail: all
        ? `${completedMaterialCount.value} dari ${all} modul Anda tandai selesai.`
        : 'Belum ada modul yang ditayangkan untuk tahap ini.',
      cta: 'Buka materi',
      route: 'talent-curriculum',
    })
  }
  if (access.value.task_phases.length > 0 || tasks.value.length > 0) {
    const { total, submitted, graded, averageScore } = taskSummary.value
    items.push({
      id: 'tasks',
      done: total > 0 && submitted >= total,
      title: 'Tugas',
      detail: total
        ? `${submitted} dari ${total} tugas terkumpul, ${graded} sudah dinilai${averageScore === null ? '' : ` (rata-rata ${averageScore})`}.`
        : 'Belum ada tugas yang ditayangkan untuk tahap ini.',
      cta: 'Buka tugas',
      route: 'talent-tasks',
    })
  }
  return items
})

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
              Status &amp; Tahapan
            </h1>
            <p class="text-sm text-slate-600 dark:text-slate-300">
              {{
                statusMeta?.description ??
                'Anda belum terdaftar di batch ini. Isi formulir pendaftaran untuk mulai.'
              }}
            </p>
          </div>

          <div
            class="flex shrink-0 flex-col gap-1 rounded-2xl border border-sky-200/70 bg-white/90 px-5 py-3.5 sm:min-w-56 dark:border-slate-700/80 dark:bg-slate-900/80"
          >
            <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Status Anda</p>
            <p
              class="text-base font-bold text-slate-950 dark:text-white"
              data-testid="participant-status"
            >
              {{ application ? selectedEntry?.badgeLabel : 'Belum terdaftar' }}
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

      <!-- EMPAT TAHAP PROGRAM, MENGIKUTI STATUS -->
      <section
        aria-labelledby="stages-title"
        data-testid="status-roadmap"
        class="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-950"
      >
        <h2 id="stages-title" class="text-base font-bold text-slate-950 dark:text-white">
          Tahapan program
        </h2>
        <ol class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <li
            v-for="(stage, i) in stages"
            :key="stage.title"
            :data-testid="`stage-${i + 1}`"
            :aria-current="stage.state === 'current' && application ? 'step' : undefined"
            class="rounded-2xl border p-4"
            :class="
              stage.state === 'current'
                ? 'border-[#0A5378] bg-[#F0F9FF] dark:border-sky-500 dark:bg-sky-950/40'
                : 'border-slate-200 dark:border-slate-800'
            "
          >
            <div class="flex items-center justify-between gap-2">
              <span
                class="grid size-7 place-items-center rounded-lg text-xs font-bold tabular-nums"
                :class="
                  stage.state === 'done'
                    ? 'bg-[#0D7A70] text-white'
                    : stage.state === 'current'
                      ? 'bg-[#0A5378] text-white dark:bg-sky-700'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                "
              >
                <Check v-if="stage.state === 'done'" class="size-4" aria-hidden="true" />
                <template v-else>{{ i + 1 }}</template>
              </span>
              <span class="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {{ application || i > 0 ? STAGE_STATE_LABEL[stage.state] : 'Mulai di sini' }}
              </span>
            </div>
            <p class="mt-3 text-sm font-bold text-slate-950 dark:text-white">{{ stage.title }}</p>
            <p class="mt-1 text-xs text-slate-600 dark:text-slate-300">{{ stage.detail }}</p>
          </li>
        </ol>
      </section>

      <!-- KELENGKAPAN DI DALAM TAHAP -->
      <section
        v-if="application && !selectedEntry?.isHistory"
        aria-labelledby="progress-title"
        class="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-950"
      >
        <h2 id="progress-title" class="text-base font-bold text-slate-950 dark:text-white">
          Kelengkapan Anda
        </h2>
        <ul class="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
          <li
            v-for="item in progressItems"
            :key="item.id"
            :data-testid="`progress-${item.id}`"
            class="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <div class="flex min-w-0 items-start gap-3">
              <CheckCircle2
                v-if="item.done"
                class="mt-0.5 size-5 shrink-0 text-[#0D7A70]"
                aria-label="Lengkap"
              />
              <Circle
                v-else
                class="mt-0.5 size-5 shrink-0 text-slate-400"
                aria-label="Belum lengkap"
              />
              <div class="min-w-0">
                <p class="text-sm font-semibold text-slate-950 dark:text-white">{{ item.title }}</p>
                <p class="text-sm text-slate-600 dark:text-slate-300">{{ item.detail }}</p>
              </div>
            </div>
            <RouterLink
              :to="{ name: item.route }"
              class="inline-flex min-h-10 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-900"
            >
              {{ item.cta }}
            </RouterLink>
          </li>
        </ul>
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
      </section>
    </template>
  </div>
</template>
