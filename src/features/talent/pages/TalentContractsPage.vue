<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Download,
  FileSignature,
  Wallet,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'
import { useAuthStore } from '@/stores/auth.store'

import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import {
  type ContractAssignmentStatus,
  type ProjectContractRecord,
  careerState,
  ensureCareerStateLoaded,
  formatRupiah,
  maskAccountNumber,
  persistCareerState,
} from '../utils/talent-career-state'

type ContractsTab = 'assignments' | 'spk'

const auth = useAuthStore()
const toast = useToast()
const { masterProfile } = useTalentBatchContext()

watch(
  () => [auth.user?.id, masterProfile.value?.full_name] as const,
  ([uid, name]) => ensureCareerStateLoaded(uid, name),
  { immediate: true },
)

const activeTab = ref<ContractsTab>('assignments')

const passedContracts = computed(() =>
  careerState.contracts.filter((c) => c.status === 'lulus_cair'),
)
const inProgressContracts = computed(() =>
  careerState.contracts.filter((c) => c.status !== 'lulus_cair'),
)
const avgQaScore = computed(() => {
  const scored = careerState.contracts.filter((c) => typeof c.qaScore === 'number')
  if (scored.length === 0) return '-'
  const sum = scored.reduce((acc, c) => acc + (c.qaScore ?? 0), 0)
  return `${Math.round(sum / scored.length)} / 100`
})
const totalPaidCompensation = computed(() =>
  passedContracts.value.reduce((acc, c) => acc + c.compensationAmount, 0),
)

const activePayoutSummary = computed(() => {
  const acc = careerState.bankAccount
  if (!acc.accountNumber) return 'Rekening belum diatur'
  return `${acc.bankName} ${maskAccountNumber(acc.accountNumber)} (${acc.accountHolder})`
})

function statusMeta(st: ContractAssignmentStatus) {
  if (st === 'lulus_cair') {
    return { label: 'Lulus QA & Cair', textClass: 'text-[#0D7A70] dark:text-teal-300' }
  }
  if (st === 'review_qa') {
    return { label: 'Menunggu Review QA', textClass: 'text-amber-700 dark:text-amber-300' }
  }
  return { label: 'Berjalan', textClass: 'text-[#0284C7] dark:text-sky-300' }
}

function signSpk(record: ProjectContractRecord) {
  record.spkStatus = 'Ditandatangani Digital'
  record.signedAt = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date())
  persistCareerState(auth.user?.id)
  toast.success(`Dokumen ${record.spkNumber} berhasil disetujui & ditandatangani secara digital.`)
}

function downloadSpkDocument(record: ProjectContractRecord) {
  const holder =
    masterProfile.value?.full_name || careerState.bankAccount.accountHolder || 'Talent Zyad'
  const lines = [
    'SURAT PERINTAH KERJA (SPK) & RINGKASAN PENUGASAN FREELANCE',
    'PT Zyad Technovation Indonesia (Zyad Cloud)',
    '------------------------------------------------------------',
    `Nomor SPK       : ${record.spkNumber}`,
    `Kode Proyek     : ${record.code}`,
    `Judul Proyek    : ${record.projectTitle}`,
    `Periode         : ${record.period}`,
    `Penerima Tugas  : ${holder}`,
    `Peran           : ${record.roleLabel}`,
    `Nilai Kompensasi: ${formatRupiah(record.compensationAmount)}`,
    `Status Kontrak  : ${record.spkStatus}${record.signedAt ? ` (${record.signedAt})` : ''}`,
    `Rekening Tujuan : ${activePayoutSummary.value}`,
    '',
    'KETENTUAN KOMPENSASI:',
    'Kompensasi proyek dicairkan setelah hasil pekerjaan lolos penilaian QA baik',
    'dan benar-benar dapat digunakan sesuai kriteria serah terima proyek.',
  ].join('\n')

  const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${record.spkNumber.replace(/[^a-zA-Z0-9-_]+/g, '-')}.txt`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
  toast.success(`Salinan dokumen ${record.spkNumber} diunduh.`)
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-contracts-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0E1E36] dark:via-[#0F2335] dark:to-[#0C292A]"
    >
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="min-w-0 space-y-1.5">
          <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
            Karier &amp; Proyek Freelance · Penugasan &amp; SPK
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Riwayat Proyek &amp; Kontrak
          </h1>
          <p class="text-sm text-slate-600 dark:text-slate-300">
            Rekap penugasan proyek, skor evaluasi QA mentor, status dokumen SPK/NDA, dan informasi
            pencairan kompensasi ke rekening Anda.
          </p>
        </div>

        <RouterLink
          :to="{ name: 'talent-payout' }"
          class="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <Wallet class="size-4 text-[#0D7A70]" aria-hidden="true" />
          <span>Rekening &amp; Pembayaran</span>
          <ArrowRight class="size-3.5" aria-hidden="true" />
        </RouterLink>
      </div>
    </section>

    <!-- 4 WIDE KPI CARDS -->
    <section
      aria-label="Ringkasan kompensasi dan kontrak"
      class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <div
        class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
      >
        <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Proyek Lulus QA</p>
        <p class="mt-2 text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
          {{ passedContracts.length }}
        </p>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Layak pakai &amp; selesai serah terima
        </p>
      </div>

      <div
        class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
      >
        <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">Rata-rata Skor QA</p>
        <p class="mt-2 text-2xl font-bold text-[#0D7A70] tabular-nums dark:text-teal-300">
          {{ avgQaScore }}
        </p>
        <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Penilaian akhir mentor &amp; QA Lead
        </p>
      </div>

      <div
        class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
      >
        <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Total Kompensasi Cair
        </p>
        <p class="mt-2 text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
          {{ formatRupiah(totalPaidCompensation) }}
        </p>
        <p class="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
          Ke {{ activePayoutSummary }}
        </p>
      </div>

      <div
        class="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
      >
        <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">
          Dalam Proses / Review QA
        </p>
        <p class="mt-2 text-2xl font-bold text-slate-950 tabular-nums dark:text-white">
          {{ inProgressContracts.length }}
        </p>
        <RouterLink
          :to="{ name: 'talent-payout' }"
          class="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline dark:text-sky-300"
        >
          <span>Verifikasi rekening tujuan</span>
          <ArrowRight class="size-3" aria-hidden="true" />
        </RouterLink>
      </div>
    </section>

    <!-- 2 MAIN TABS -->
    <section
      class="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950"
    >
      <div
        class="flex flex-wrap items-center gap-1 border-b border-slate-100 px-4 pt-3 dark:border-slate-800"
        role="tablist"
        aria-label="Tab riwayat proyek dan SPK"
      >
        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'assignments'"
          data-testid="contracts-tab-assignments"
          class="inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition"
          :class="
            activeTab === 'assignments'
              ? 'border-[#0A5378] text-[#0A5378] dark:border-sky-400 dark:text-sky-300'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          "
          @click="activeTab = 'assignments'"
        >
          <Award class="size-4" aria-hidden="true" />
          <span>Riwayat Penugasan ({{ careerState.contracts.length }})</span>
        </button>

        <button
          type="button"
          role="tab"
          :aria-selected="activeTab === 'spk'"
          data-testid="contracts-tab-spk"
          class="inline-flex min-h-11 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition"
          :class="
            activeTab === 'spk'
              ? 'border-[#0A5378] text-[#0A5378] dark:border-sky-400 dark:text-sky-300'
              : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          "
          @click="activeTab = 'spk'"
        >
          <FileSignature class="size-4" aria-hidden="true" />
          <span>Dokumen SPK &amp; NDA ({{ careerState.contracts.length }})</span>
        </button>
      </div>

      <!-- TAB 1: RIWAYAT PENUGASAN -->
      <div
        v-if="activeTab === 'assignments'"
        class="divide-y divide-slate-100 dark:divide-slate-800/80"
      >
        <article v-for="item in careerState.contracts" :key="item.id" class="space-y-4 p-5 sm:p-6">
          <div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div class="min-w-0 space-y-1">
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span class="font-mono font-bold text-[#0A5378] dark:text-sky-300">{{
                  item.code
                }}</span>
                <span class="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                <span class="text-slate-500 tabular-nums dark:text-slate-400">{{
                  item.period
                }}</span>
                <span class="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                <span class="font-bold" :class="statusMeta(item.status).textClass">
                  {{ statusMeta(item.status).label }}
                </span>
              </div>

              <h2 class="text-base font-bold text-slate-950 dark:text-white">
                {{ item.projectTitle }}
              </h2>

              <p class="text-xs text-slate-500 dark:text-slate-400">
                {{ item.roleLabel }} · Nomor SPK <span class="font-mono">{{ item.spkNumber }}</span>
              </p>
            </div>

            <div class="shrink-0 text-left lg:text-right">
              <p class="text-lg font-bold text-slate-950 tabular-nums dark:text-white">
                {{ formatRupiah(item.compensationAmount) }}
              </p>
              <p
                v-if="item.paidAt"
                class="mt-0.5 text-xs text-[#0D7A70] tabular-nums dark:text-teal-300"
              >
                Cair {{ item.paidAt }} · {{ activePayoutSummary }}
              </p>
              <p
                v-else
                class="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400"
              >
                <Clock class="size-3.5" aria-hidden="true" />
                <span>Cair setelah lulus QA &amp; serah terima</span>
              </p>
            </div>
          </div>

          <div
            class="flex flex-col justify-between gap-3 rounded-xl bg-slate-50/75 p-4 text-xs sm:flex-row sm:items-center dark:bg-slate-900/60"
          >
            <div class="space-y-1">
              <p class="font-bold text-slate-800 dark:text-slate-100">
                Catatan Evaluasi Mentor
                <template v-if="item.qaScore !== null">
                  ·
                  <span class="text-[#0D7A70] tabular-nums dark:text-teal-300"
                    >Skor QA {{ item.qaScore }}/100</span
                  >
                </template>
              </p>
              <p class="leading-relaxed text-slate-600 dark:text-slate-300">
                {{ item.mentorEvaluation }}
              </p>
            </div>

            <button
              v-if="item.spkStatus === 'Menunggu Tanda Tangan'"
              type="button"
              class="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#0A5378] px-3.5 text-xs font-semibold text-white hover:bg-[#084260]"
              @click="signSpk(item)"
            >
              <FileSignature class="size-3.5" aria-hidden="true" />
              <span>Setujui SPK</span>
            </button>
          </div>
        </article>
      </div>

      <!-- TAB 2: DOKUMEN SPK & NDA TABLE -->
      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[760px] text-left text-sm">
          <thead
            class="border-b border-slate-100 bg-slate-50/75 text-xs font-semibold text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400"
          >
            <tr>
              <th class="px-5 py-3.5">Nomor SPK &amp; Proyek</th>
              <th class="px-4 py-3.5">Nilai Kompensasi</th>
              <th class="px-4 py-3.5">Status Kontrak</th>
              <th class="px-5 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800/80">
            <tr v-for="item in careerState.contracts" :key="`spk-${item.id}`">
              <td class="px-5 py-4">
                <p class="font-mono text-xs font-bold text-[#0A5378] dark:text-sky-300">
                  {{ item.spkNumber }}
                </p>
                <p class="mt-0.5 font-semibold text-slate-950 dark:text-white">
                  {{ item.projectTitle }}
                </p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  {{ item.code }} · {{ item.roleLabel }}
                </p>
              </td>
              <td class="px-4 py-4 font-bold text-slate-950 tabular-nums dark:text-white">
                {{ formatRupiah(item.compensationAmount) }}
              </td>
              <td class="px-4 py-4 text-xs">
                <span
                  class="inline-flex items-center gap-1 font-bold"
                  :class="
                    item.spkStatus === 'Ditandatangani Digital'
                      ? 'text-[#0D7A70] dark:text-teal-300'
                      : 'text-amber-700 dark:text-amber-300'
                  "
                >
                  <CheckCircle2
                    v-if="item.spkStatus === 'Ditandatangani Digital'"
                    class="size-3.5"
                    aria-hidden="true"
                  />
                  <Clock v-else class="size-3.5" aria-hidden="true" />
                  <span>{{ item.spkStatus }}</span>
                </span>
                <p
                  v-if="item.signedAt"
                  class="mt-0.5 text-slate-500 tabular-nums dark:text-slate-400"
                >
                  Ditandatangani {{ item.signedAt }}
                </p>
              </td>
              <td class="px-5 py-4 text-right">
                <div class="inline-flex items-center gap-2">
                  <button
                    v-if="item.spkStatus === 'Menunggu Tanda Tangan'"
                    type="button"
                    :data-testid="`sign-spk-btn-${item.id}`"
                    class="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[#0A5378] px-3.5 text-xs font-semibold text-white hover:bg-[#084260]"
                    @click="signSpk(item)"
                  >
                    <FileSignature class="size-3.5" aria-hidden="true" />
                    <span>Setujui &amp; Tanda Tangani</span>
                  </button>
                  <button
                    type="button"
                    class="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                    @click="downloadSpkDocument(item)"
                  >
                    <Download class="size-3.5" aria-hidden="true" />
                    <span>Unduh PDF</span>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
