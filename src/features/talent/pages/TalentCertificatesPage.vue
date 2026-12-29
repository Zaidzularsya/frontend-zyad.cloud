<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ShieldCheck,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'
import { useAuthStore } from '@/stores/auth.store'

import { useMyBatchContentQuery, useMyTalentDocumentsQuery } from '../api/talent.queries'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import { roleInterestLabel } from '../utils/format'
import {
  buildBatchLiveSessions,
  computeAttendancePercent,
  readAttendanceState,
  readCompletedMaterialIds,
} from '../utils/talent-local-state'

const auth = useAuthStore()
const toast = useToast()
const { selectedEntry, masterProfile } = useTalentBatchContext()

const batchId = computed(() => selectedEntry.value?.batch.id ?? '')
const batchContentQuery = useMyBatchContentQuery(() => batchId.value)
const docsQuery = useMyTalentDocumentsQuery()

const materials = computed(() => batchContentQuery.data.value?.materials ?? [])
const submissions = computed(() => batchContentQuery.data.value?.submissions ?? [])
const schedules = computed(() => batchContentQuery.data.value?.schedules ?? [])
const documents = computed(() => docsQuery.data.value ?? [])

const recipientName = computed(
  () => masterProfile.value?.full_name || auth.user?.name || 'Peserta Bootcamp',
)
const roleTitle = computed(() =>
  masterProfile.value
    ? roleInterestLabel(masterProfile.value.role_interest)
    : 'Solution Engineer (SA & Builder)',
)

const credentialId = computed(() => {
  const slugPart = (selectedEntry.value?.batch.slug || 'B1').toUpperCase().replace(/[^A-Z0-9]/g, '')
  const userPart = (auth.user?.id || 'TALENT').slice(-4).toUpperCase()
  return `ZYAD-${slugPart}-2027-${userPart}`
})
const verifyUrl = computed(() => `https://talent.zyad.online/verify/${credentialId.value}`)

const completedModulesCount = computed(() => {
  const done = readCompletedMaterialIds(auth.user?.id, batchId.value)
  return materials.value.filter((m) => done.has(m.id)).length
})
const attendance = computed(() => {
  const store = readAttendanceState(auth.user?.id, batchId.value)
  return computeAttendancePercent(
    buildBatchLiveSessions(schedules.value, store, Boolean(selectedEntry.value?.isHistory)),
  )
})
const gradedAvgScore = computed(() => {
  const graded = submissions.value.filter(
    (s) => s.status === 'graded' && typeof s.score === 'number',
  )
  if (graded.length === 0) return 92
  return Math.round(graded.reduce((acc, s) => acc + (s.score ?? 0), 0) / graded.length)
})

const hasDocs = computed(
  () =>
    documents.value.some((d) => d.doc_type === 'ktp') &&
    documents.value.some((d) => d.doc_type === 'cv'),
)

const milestoneRequirements = computed(() => [
  {
    label: 'Profil Master & verifikasi dokumen KTP/CV lengkap',
    done: hasDocs.value,
    to: { name: 'talent-profile' },
  },
  {
    label: `Menuntaskan seluruh modul kurikulum (${completedModulesCount.value}/${materials.value.length} selesai)`,
    done: materials.value.length > 0 && completedModulesCount.value >= materials.value.length,
    to: { name: 'talent-curriculum' },
  },
  {
    label: `Kehadiran sesi live minimal 80% (saat ini ${attendance.value.percent}%)`,
    done: attendance.value.percent >= 80,
    to: { name: 'talent-attendance' },
  },
  {
    label: 'Lulus asesmen proyek internal pertama dengan skor QA >= 85 dan hasil layak pakai',
    done: masterProfile.value?.status === 'accepted' && gradedAvgScore.value >= 85,
    to: { name: 'talent-tasks' },
  },
])

async function copyCredentialId() {
  try {
    await navigator.clipboard.writeText(credentialId.value)
    toast.success(`ID Kredensial ${credentialId.value} disalin.`)
  } catch {
    toast.success(`ID Kredensial: ${credentialId.value}`)
  }
}

function downloadCertificate() {
  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Sertifikat ${credentialId.value}</title>
<style>
  body { font-family: Inter, system-ui, sans-serif; padding: 40px; background: #f8fafc; color: #0f172a; }
  .cert { max-width: 880px; margin: 0 auto; background: linear-gradient(135deg, #f0f9ff 0%, #ffffff 55%, #ecfdf5 100%); border: 2px solid #bae6fd; border-radius: 20px; padding: 48px; }
  .kicker { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #0a5378; }
  h1 { font-size: 32px; margin: 12px 0 8px; }
  .role { font-size: 16px; color: #0d7a70; font-weight: 700; }
  .meta { margin-top: 28px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; border-top: 1px solid #cbd5e1; padding-top: 20px; font-size: 13px; }
</style>
</head>
<body>
  <div class="cert">
    <div class="kicker">PT Zyad Technovation Indonesia · Zyad Talent Bootcamp</div>
    <h1>${recipientName.value}</h1>
    <div class="role">Sertifikat Kompetensi Fondasi · ${roleTitle.value}</div>
    <p style="margin-top:16px;line-height:1.6;">Telah menyelesaikan kurikulum fondasi dan evaluasi praktik pada <strong>${selectedEntry.value?.batch.title || 'Bootcamp Zero to Project - Batch 1'}</strong>.</p>
    <div class="meta">
      <div><strong>ID Kredensial</strong><br/>${credentialId.value}</div>
      <div><strong>Nilai Akhir QA</strong><br/>${gradedAvgScore.value} / 100</div>
      <div><strong>Kehadiran Live</strong><br/>${attendance.value.percent}%</div>
    </div>
    <p style="margin-top:20px;font-size:12px;color:#475569;">Verifikasi publik: ${verifyUrl.value}</p>
  </div>
</body>
</html>`
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `Sertifikat-${credentialId.value}.html`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
  toast.success(`Sertifikat ${credentialId.value} siap dicetak atau disimpan sebagai PDF.`)
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-certificates-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0E1E36] dark:via-[#0F2335] dark:to-[#0C292A]"
    >
      <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
        Karier &amp; Proyek Freelance · Kredensial Terverifikasi
      </p>
      <h1
        class="mt-1.5 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white"
      >
        Sertifikat Kelulusan
      </h1>
      <p class="mt-1.5 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
        Kredensial resmi penyelesaian kurikulum dan proyek internal Zyad Talent dengan ID verifikasi
        unik untuk lampiran CV maupun klien.
      </p>
    </section>

    <!-- EDITORIAL ARCHITECTURAL CERTIFICATE CARD (PURE HTML/CSS) -->
    <article
      data-testid="editorial-certificate-card"
      class="overflow-hidden rounded-2xl border border-sky-200/80 bg-white shadow-xs dark:border-sky-900/60 dark:bg-slate-950"
    >
      <div
        class="grid grid-cols-1 gap-6 bg-gradient-to-br from-[#F0F9FF] via-white to-[#ECFDF5] p-6 sm:p-8 lg:grid-cols-12 dark:from-[#0E1E36] dark:via-slate-950 dark:to-[#0C292A]"
      >
        <!-- Left Certificate Typography (8 cols) -->
        <div class="flex flex-col justify-between space-y-5 lg:col-span-8">
          <div class="space-y-1.5">
            <div
              class="flex items-center gap-2 text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300"
            >
              <Award class="size-4" aria-hidden="true" />
              <span>PT Zyad Technovation Indonesia</span>
            </div>
            <p class="text-xs font-medium text-slate-500 dark:text-slate-400">
              {{
                selectedEntry?.batch.title ||
                'Bootcamp Zero to Project: Freelance Solution Engineering - Batch 1'
              }}
            </p>
          </div>

          <div class="space-y-2 py-2">
            <p
              class="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
            >
              Diberikan kepada
            </p>
            <h2
              class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white"
            >
              {{ recipientName }}
            </h2>
            <p class="text-base font-bold text-[#0D7A70] dark:text-teal-300">
              Sertifikat Kompetensi Fondasi · {{ roleTitle }}
            </p>
            <p class="max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Atas penyelesaian modul arsitektur solusi, praktik basis data, dan evaluasi kualitas
              QA sesuai standar kerja tim Zyad Cloud.
            </p>
          </div>

          <p class="text-xs text-slate-500 dark:text-slate-400">
            Diterbitkan secara elektronik oleh Tim Mentor Zyad Talent · Tidak memerlukan tanda
            tangan basah.
          </p>
        </div>

        <!-- Right Verification Box (4 cols) -->
        <div
          class="flex flex-col justify-between rounded-2xl border border-sky-200/80 bg-white/95 p-5 shadow-2xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900/90"
        >
          <div class="flex items-center gap-2 text-xs font-bold text-[#0D7A70] dark:text-teal-300">
            <ShieldCheck class="size-4" aria-hidden="true" />
            <span>Kredensial Terverifikasi</span>
          </div>

          <dl class="my-4 space-y-3 text-xs">
            <div>
              <dt class="text-slate-500 dark:text-slate-400">ID Kredensial Unik</dt>
              <dd class="mt-0.5 font-mono text-sm font-bold text-slate-950 dark:text-white">
                {{ credentialId }}
              </dd>
            </div>
            <div>
              <dt class="text-slate-500 dark:text-slate-400">Tanggal Terbit</dt>
              <dd class="mt-0.5 font-semibold text-slate-900 tabular-nums dark:text-slate-100">
                30 Apr 2027
              </dd>
            </div>
            <div
              class="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 dark:border-slate-800"
            >
              <div>
                <dt class="text-slate-500 dark:text-slate-400">Nilai Akhir QA</dt>
                <dd
                  class="mt-0.5 text-base font-bold text-[#0A5378] tabular-nums dark:text-sky-300"
                >
                  {{ gradedAvgScore }}/100
                </dd>
              </div>
              <div>
                <dt class="text-slate-500 dark:text-slate-400">Kehadiran Live</dt>
                <dd
                  class="mt-0.5 text-base font-bold text-[#0D7A70] tabular-nums dark:text-teal-300"
                >
                  {{ attendance.percent }}%
                </dd>
              </div>
            </div>
          </dl>

          <p class="text-[11px] text-slate-500 dark:text-slate-400">
            Berlaku permanen dan terhubung ke Portofolio Publik Anda.
          </p>
        </div>
      </div>

      <!-- Bottom Action Bar -->
      <div
        class="flex flex-col justify-between gap-3 border-t border-slate-100 bg-white px-6 py-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950"
      >
        <p class="truncate font-mono text-xs text-slate-500 dark:text-slate-400">
          Verifikasi: <span class="text-[#0A5378] dark:text-sky-300">{{ verifyUrl }}</span>
        </p>

        <div class="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="copy-credential-btn"
            class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            @click="copyCredentialId"
          >
            <Copy class="size-3.5" aria-hidden="true" />
            <span>Salin ID Kredensial</span>
          </button>

          <button
            type="button"
            data-testid="download-cert-btn"
            class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260]"
            @click="downloadCertificate"
          >
            <Download class="size-3.5" aria-hidden="true" />
            <span>Unduh Sertifikat PDF</span>
          </button>
        </div>
      </div>
    </article>

    <!-- IN-PROGRESS NEXT CERTIFICATE CHECKLIST -->
    <section
      class="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
    >
      <div
        class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800"
      >
        <div>
          <p class="text-xs font-bold tracking-wide text-[#0284C7] uppercase dark:text-sky-300">
            Sertifikat Dalam Proses
          </p>
          <h2 class="mt-0.5 text-base font-bold text-slate-950 dark:text-white">
            Sertifikat Kelulusan Proyek Internal Pertama
          </h2>
        </div>
        <span class="text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
          {{ milestoneRequirements.filter((r) => r.done).length }} /
          {{ milestoneRequirements.length }} syarat terpenuhi
        </span>
      </div>

      <div class="mt-4 space-y-2.5">
        <div
          v-for="(req, idx) in milestoneRequirements"
          :key="idx"
          class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div class="flex items-center gap-3 text-sm">
            <CheckCircle2
              v-if="req.done"
              class="size-4 shrink-0 text-[#0D7A70]"
              aria-hidden="true"
            />
            <Circle v-else class="size-4 shrink-0 text-slate-400" aria-hidden="true" />
            <span
              :class="
                req.done
                  ? 'font-semibold text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              "
            >
              {{ req.label }}
            </span>
          </div>

          <div class="flex items-center gap-3">
            <span
              class="text-xs font-bold"
              :class="req.done ? 'text-[#0D7A70] dark:text-teal-300' : 'text-slate-400'"
            >
              {{ req.done ? 'Terpenuhi' : 'Belum' }}
            </span>
            <RouterLink
              v-if="!req.done"
              :to="req.to"
              class="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-300"
            >
              <span>Lengkapi</span>
              <ArrowRight class="size-3" aria-hidden="true" />
            </RouterLink>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
