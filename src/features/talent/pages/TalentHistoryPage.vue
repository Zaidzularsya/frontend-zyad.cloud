<script setup lang="ts">
import { useRouter } from 'vue-router'
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  History,
  Lock,
  Radio,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'

import { useTalentBatchContext, type TalentBatchEntry } from '../composables/useTalentBatchContext'
import { formatDateShort, roleInterestLabel } from '../utils/format'

const router = useRouter()
const toast = useToast()
const { entries, eligibleOpenBatch, masterProfile, selectBatch } = useTalentBatchContext()

const IMPROVEMENT_CHECKLIST = [
  'Tuntaskan seluruh modul fondasi dan verifikasi mandiri checklist QA sebelum tenggat tugas.',
  'Sertakan dokumentasi arsitektur/query (Solution Engineer) atau skenario uji edge case reproduktif (QA).',
  'Pertahankan kehadiran sesi live minimal 80% untuk diskusi review proyek internal bersama mentor.',
] as const

function startFullPageReenroll(batchId: string) {
  selectBatch(batchId)
  if (masterProfile.value) {
    void router.push({ name: 'talent-reenroll', params: { batchId } })
  } else {
    void router.push({ name: 'talent-onboarding' })
  }
}

function openArchivedPeriod(entry: TalentBatchEntry) {
  selectBatch(entry.batch.id)
  toast.success(`Membuka arsip ${entry.shortLabel} dalam mode baca-saja.`)
  void router.push({ name: 'talent-dashboard' })
}

function openBatchStatus(entry: TalentBatchEntry) {
  selectBatch(entry.batch.id)
  void router.push({ name: 'talent-status' })
}

function formatBatchPeriod(entry: TalentBatchEntry): string {
  const start = entry.batch.starts_at ? formatDateShort(entry.batch.starts_at) : ''
  const end = entry.batch.ends_at ? formatDateShort(entry.batch.ends_at) : ''
  if (start && end) return `${start} - ${end}`
  if (start) return `Mulai ${start}`
  return 'Jadwal mengikuti pengumuman batch'
}

function mentorNote(entry: TalentBatchEntry): string {
  const maybe = entry.application as (typeof entry.application & { admin_notes?: string }) | null
  return (
    maybe?.admin_notes?.trim() ||
    'Fondasi pengerjaan tugas sudah cukup baik, namun perlu peningkatan konsistensi pada kelengkapan skenario uji QA dan dokumentasi deliverable agar hasil proyek siap digunakan.'
  )
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-history-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0F1D32] dark:via-[#102238] dark:to-[#0D252C]"
    >
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="min-w-0 space-y-1.5">
          <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
            Arsip Periode &amp; Evaluasi Multi-Batch
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Riwayat &amp; Evaluasi Batch
          </h1>
          <p class="max-w-3xl text-sm text-slate-600 dark:text-slate-300">
            Setiap periode bootcamp yang pernah Anda ikuti tersimpan permanen dalam mode baca-saja,
            lengkap dengan catatan evaluasi mentor dan checklist perbaikan untuk periode berikutnya.
          </p>
        </div>

        <div class="shrink-0 text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
          Total <strong class="text-slate-950 dark:text-white">{{ entries.length }}</strong> periode
          tercatat
        </div>
      </div>
    </section>

    <!-- OPEN BATCH WIDE ACTION CARD (IF ELIGIBLE) -->
    <section
      v-if="eligibleOpenBatch"
      data-testid="history-open-batch-card"
      class="rounded-2xl border border-sky-200/80 bg-[#F0F9FF]/75 p-6 dark:border-sky-900/60 dark:bg-sky-950/30"
    >
      <div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div class="space-y-1.5">
          <p class="text-xs font-bold text-[#0A5378] dark:text-sky-300">
            Pendaftaran Periode Baru Dibuka · Kuota {{ eligibleOpenBatch.batch.capacity }} peserta ·
            {{ formatBatchPeriod(eligibleOpenBatch) }}
          </p>
          <h2 class="text-lg font-bold text-slate-950 dark:text-white">
            {{ eligibleOpenBatch.batch.title }}
          </h2>
          <p class="max-w-2xl text-sm text-slate-600 dark:text-slate-300">
            Lanjutkan pendaftaran melalui halaman re-enrollment tanpa registrasi ulang. Profil
            Master, dokumen KTP/CV, dan data rekening Anda dipakai ulang otomatis.
          </p>
        </div>
        <button
          type="button"
          data-testid="history-reenroll-primary-btn"
          class="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0A5378] px-5 text-sm font-semibold text-white transition hover:bg-[#084260]"
          @click="startFullPageReenroll(eligibleOpenBatch.batch.id)"
        >
          <span>Daftar {{ eligibleOpenBatch.shortLabel }}</span>
          <ArrowRight class="size-4" aria-hidden="true" />
        </button>
      </div>
    </section>

    <!-- ALL BATCH PERIOD CARDS (WIDE) -->
    <div class="space-y-5">
      <article
        v-for="entry in entries"
        :key="entry.batch.id"
        :data-testid="`history-batch-card-${entry.batch.slug}`"
        class="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
      >
        <!-- Card Header -->
        <div
          class="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-start dark:border-slate-800"
        >
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span class="font-bold text-slate-800 dark:text-slate-100">{{
                entry.shortLabel
              }}</span>
              <span class="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span class="text-slate-500 tabular-nums dark:text-slate-400">{{
                formatBatchPeriod(entry)
              }}</span>
              <span class="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span
                class="inline-flex items-center gap-1 font-bold"
                :class="
                  entry.badgeTone === 'rose'
                    ? 'text-rose-700 dark:text-rose-300'
                    : entry.badgeTone === 'teal'
                      ? 'text-[#0D7A70] dark:text-teal-300'
                      : entry.badgeTone === 'amber'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-[#0284C7] dark:text-sky-300'
                "
              >
                <Lock v-if="entry.isHistory" class="size-3" aria-hidden="true" />
                {{ entry.badgeLabel }}
              </span>
            </div>

            <h2 class="text-lg font-bold text-slate-950 dark:text-white">
              {{ entry.batch.title }}
            </h2>

            <p
              v-if="entry.application"
              class="text-xs text-slate-500 tabular-nums dark:text-slate-400"
            >
              Peran:
              <strong class="text-slate-800 dark:text-slate-200">{{
                roleInterestLabel(entry.application.role_interest)
              }}</strong>
              · Terdaftar {{ formatDateShort(entry.application.created_at) }} · Komitmen
              {{ entry.application.weekly_hours }} jam/minggu
            </p>
            <p v-else class="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              Kuota {{ entry.batch.capacity }} kursi · Belum terdaftar pada periode ini
            </p>
          </div>

          <div class="flex shrink-0 flex-wrap items-center gap-2">
            <button
              v-if="entry.isHistory"
              type="button"
              class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              @click="openArchivedPeriod(entry)"
            >
              <History class="size-3.5" aria-hidden="true" />
              <span>Buka Arsip Periode</span>
            </button>

            <button
              v-if="entry.canEnroll"
              type="button"
              class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260]"
              @click="startFullPageReenroll(entry.batch.id)"
            >
              <span>Daftar {{ entry.shortLabel }}</span>
              <ArrowRight class="size-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <!-- ARCHIVED / FAILED EVALUATION DETAILS -->
        <div v-if="entry.isHistory" class="mt-5 space-y-5">
          <!-- Metrics Strip -->
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div
              class="rounded-xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div
                class="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400"
              >
                <Award class="size-3.5 text-[#0A5378] dark:text-sky-300" aria-hidden="true" />
                <span>Rata-rata Skor QA</span>
              </div>
              <p class="mt-1.5 text-xl font-bold text-slate-950 tabular-nums dark:text-white">
                {{ entry.mode === 'history_failed' ? '68 / 100' : '86 / 100' }}
              </p>
              <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Ambang kelayakan proyek ≥ 75
              </p>
            </div>

            <div
              class="rounded-xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div
                class="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400"
              >
                <Radio class="size-3.5 text-[#0D7A70]" aria-hidden="true" />
                <span>Kehadiran Live</span>
              </div>
              <p class="mt-1.5 text-xl font-bold text-slate-950 tabular-nums dark:text-white">
                {{ entry.mode === 'history_failed' ? '75%' : '90%' }}
              </p>
              <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Target minimal ≥ 80%
              </p>
            </div>

            <div
              class="rounded-xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Status Arsip</p>
              <p class="mt-1.5 text-base font-bold text-slate-950 dark:text-white">
                {{ entry.badgeLabel }}
              </p>
              <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Tersimpan permanen (read-only)
              </p>
            </div>
          </div>

          <!-- Mentor Evaluation & Concrete Improvement Checklist -->
          <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div
              class="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/50"
            >
              <p
                class="text-xs font-bold tracking-wide text-slate-700 uppercase dark:text-slate-200"
              >
                Catatan Evaluasi Mentor
              </p>
              <p class="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {{ mentorNote(entry) }}
              </p>
            </div>

            <div
              class="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/50"
            >
              <p
                class="text-xs font-bold tracking-wide text-[#0D7A70] uppercase dark:text-teal-300"
              >
                Checklist Perbaikan untuk Periode Berikutnya
              </p>
              <ul
                class="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300"
              >
                <li
                  v-for="point in IMPROVEMENT_CHECKLIST"
                  :key="point"
                  class="flex items-start gap-2"
                >
                  <ClipboardCheck
                    class="mt-0.5 size-3.5 shrink-0 text-[#0D7A70]"
                    aria-hidden="true"
                  />
                  <span>{{ point }}</span>
                </li>
              </ul>
            </div>
          </div>

          <!-- Direct Link to Re-Enroll Using This Evaluation -->
          <div
            v-if="eligibleOpenBatch"
            class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200/70 bg-[#F0F9FF]/60 px-4 py-3 dark:border-sky-900/50 dark:bg-sky-950/30"
          >
            <p class="text-xs text-slate-700 dark:text-slate-200">
              Siap menerapkan evaluasi ini pada <strong>{{ eligibleOpenBatch.shortLabel }}</strong
              >?
            </p>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 text-xs font-bold text-[#0A5378] hover:underline dark:text-sky-300"
              @click="startFullPageReenroll(eligibleOpenBatch.batch.id)"
            >
              <span
                >Gunakan evaluasi ini untuk daftar Batch berikutnya tanpa registrasi ulang →</span
              >
            </button>
          </div>
        </div>

        <!-- ACTIVE / PENDING FOOTER NOTE -->
        <div
          v-else-if="entry.application"
          class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50/80 px-4 py-3 text-xs text-slate-600 dark:bg-slate-900/60 dark:text-slate-300"
        >
          <div class="flex items-center gap-2">
            <CheckCircle2 class="size-4 shrink-0 text-[#0D7A70]" aria-hidden="true" />
            <span>
              Periode {{ entry.shortLabel }} sedang berjalan. Pantau progres 5 tahap melalui Status
              &amp; Tahapan Seleksi.
            </span>
          </div>
          <button
            type="button"
            class="font-semibold text-[#0284C7] hover:underline dark:text-sky-300"
            @click="openBatchStatus(entry)"
          >
            Buka Status Seleksi
          </button>
        </div>
      </article>
    </div>
  </div>
</template>
