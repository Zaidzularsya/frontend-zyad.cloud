<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Lock,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'
import { useAuthStore } from '@/stores/auth.store'

import { useMyBatchContentQuery, useMyTalentDocumentsQuery } from '../api/talent.queries'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import { roleInterestLabel } from '../utils/format'
import {
  careerState,
  ensureCareerStateLoaded,
  formatRupiah,
  persistCareerState,
} from '../utils/talent-career-state'
import { readCompletedMaterialIds } from '../utils/talent-local-state'

type ProjectFilter = 'all' | 'my_role' | 'solution_engineer' | 'qa'

interface ProjectOpportunity {
  id: string
  code: string
  projectType: 'Proyek Internal Perdana' | 'Proyek Klien Zyad'
  targetRole: 'solution_engineer' | 'qa'
  title: string
  summary: string
  compensationEstimate: number
  minQaScore: number
  durationLabel: string
  slotsFilled: number
  slotsTotal: number
  deadlineLabel: string
  stack: string[]
  deliverables: string[]
  qaHandoverCriteria: string[]
}

const PROJECTS: readonly ProjectOpportunity[] = [
  {
    id: 'prj-2027-01',
    code: 'PRJ-2027-01',
    projectType: 'Proyek Internal Perdana',
    targetRole: 'solution_engineer',
    title: 'Modul Automasi Reminder Tagihan & Status Isolir Pelanggan ISP',
    summary:
      'Membangun dashboard pemantauan jatuh tempo tagihan, sinkronisasi status pelanggan, serta log pengiriman notifikasi WhatsApp otomatis terintegrasi API Zyad Cloud.',
    compensationEstimate: 4500000,
    minQaScore: 85,
    durationLabel: '3 minggu',
    slotsFilled: 1,
    slotsTotal: 2,
    deadlineLabel: '18 Mei 2027',
    stack: ['Vue 3', 'TypeScript', 'PostgreSQL', 'REST API'],
    deliverables: [
      'Dokumen Solution Architecture & skema tabel migrasi PostgreSQL',
      'Implementasi API dan antarmuka responsif desktop + mobile 375px',
      'Dokumentasi handover endpoint & skenario rollback produksi',
    ],
    qaHandoverCriteria: [
      'Skor QA >= 85 dari mentor dengan nol bug kritis atau blokir rilis',
      'Seluruh validasi form, empty/error state, dan responsif mobile teruji bersih',
      'Hasil proyek benar-benar dapat digunakan oleh tim operasional internal',
    ],
  },
  {
    id: 'prj-2027-02',
    code: 'PRJ-2027-02',
    projectType: 'Proyek Internal Perdana',
    targetRole: 'qa',
    title: 'End-to-End QA Automation & Audit Responsivitas Portal Pelanggan',
    summary:
      'Menyusun test plan komprehensif, skenario regresi Playwright untuk alur pendaftaran hingga pembayaran, serta verifikasi lintas perangkat mobile dan dark mode.',
    compensationEstimate: 3250000,
    minQaScore: 85,
    durationLabel: '2 minggu',
    slotsFilled: 0,
    slotsTotal: 2,
    deadlineLabel: '22 Mei 2027',
    stack: ['Playwright E2E', 'Postman', 'QA Matrix', 'Bug Triage'],
    deliverables: [
      'Dokumen Test Plan & Acceptance Matrix (minimal 30 skenario positif/negatif)',
      'Suite skrip otomatis Playwright yang dapat dijalankan ulang di CI',
      'Laporan bug reproduktif lengkap dengan bukti screenshot & verifikasi perbaikan',
    ],
    qaHandoverCriteria: [
      'Skor QA >= 85 untuk ketepatan cakupan edge case dan kejelasan laporan bug',
      'Seluruh skenario kritis berjalan deterministik tanpa flaky test',
      'Laporan uji dapat langsung dipakai tim engineering untuk sign-off rilis',
    ],
  },
  {
    id: 'prj-2027-03',
    code: 'PRJ-2027-03',
    projectType: 'Proyek Klien Zyad',
    targetRole: 'solution_engineer',
    title: 'Integrasi Katalog Produk & Formulir Lead Multi-Cabang B2B',
    summary:
      'Merancang dan membangun halaman katalog dinamis multi-cabang beserta routing lead otomatis ke tim sales daerah dengan validasi data dan analitik konversi.',
    compensationEstimate: 6000000,
    minQaScore: 85,
    durationLabel: '4 minggu',
    slotsFilled: 1,
    slotsTotal: 3,
    deadlineLabel: '30 Mei 2027',
    stack: ['Nuxt 3 / Vue 3', 'PostgreSQL', 'REST API', 'Tailwind CSS'],
    deliverables: [
      'Perancangan alur data multi-cabang dan API publik tervalidasi',
      'Antarmuka katalog & formulir lead responsif cepat (WCAG AA)',
      'Panduan operasional admin dan uji smoke test bersama tim QA',
    ],
    qaHandoverCriteria: [
      'Skor QA >= 85 serta lolos uji penerimaan klien (UAT) tanpa regresi',
      'Zero horizontal overflow pada mobile 375px dan performa muat halaman cepat',
      'Kode siap deploy ke staging & produksi sesuai standar Zyad Cloud',
    ],
  },
]

const auth = useAuthStore()
const toast = useToast()
const { selectedEntry, masterProfile } = useTalentBatchContext()

watch(
  () => [auth.user?.id, masterProfile.value?.full_name] as const,
  ([uid, name]) => ensureCareerStateLoaded(uid, name),
  { immediate: true },
)

const batchId = computed(() => selectedEntry.value?.batch.id ?? '')
const batchContentQuery = useMyBatchContentQuery(() => batchId.value)
const docsQuery = useMyTalentDocumentsQuery()

const materials = computed(() => batchContentQuery.data.value?.materials ?? [])
const submissions = computed(() => batchContentQuery.data.value?.submissions ?? [])
const documents = computed(() => docsQuery.data.value ?? [])

const isEligible = computed(() => masterProfile.value?.status === 'accepted')
const myRole = computed<'solution_engineer' | 'qa'>(() =>
  masterProfile.value?.role_interest === 'qa' ? 'qa' : 'solution_engineer',
)

const hasDocs = computed(
  () =>
    documents.value.some((d) => d.doc_type === 'ktp') &&
    documents.value.some((d) => d.doc_type === 'cv'),
)
const completedModulesCount = computed(() => {
  const done = readCompletedMaterialIds(auth.user?.id, batchId.value)
  return materials.value.filter((m) => done.has(m.id)).length
})
const gradedTasksCount = computed(
  () => submissions.value.filter((s) => s.status === 'graded').length,
)

const PROJECT_FILTER_TABS: ReadonlyArray<{ id: ProjectFilter; label: string }> = [
  { id: 'all', label: 'Semua Proyek' },
  { id: 'my_role', label: 'Sesuai Peran Saya' },
  { id: 'solution_engineer', label: 'Solution Engineer' },
  { id: 'qa', label: 'QA' },
]

const filterMode = ref<ProjectFilter>('all')
const searchQuery = ref('')
const expandedIds = ref<Set<string>>(new Set())

const filteredProjects = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return PROJECTS.filter((p) => {
    if (filterMode.value === 'my_role' && p.targetRole !== myRole.value) return false
    if (filterMode.value === 'solution_engineer' && p.targetRole !== 'solution_engineer')
      return false
    if (filterMode.value === 'qa' && p.targetRole !== 'qa') return false
    if (q) {
      const hay = `${p.code} ${p.title} ${p.summary} ${p.stack.join(' ')}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})

function toggleScope(id: string) {
  const next = new Set(expandedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedIds.value = next
}

function hasApplied(id: string): boolean {
  return careerState.projectInterests.includes(id)
}

function applyProject(project: ProjectOpportunity) {
  if (!isEligible.value) return
  if (hasApplied(project.id)) return
  careerState.projectInterests.push(project.id)
  persistCareerState(auth.user?.id)
  toast.success(`Minat untuk ${project.code} berhasil dikirim ke tim Project Manager Zyad.`)
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-projects-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0E1E36] dark:via-[#0F2335] dark:to-[#0C292A]"
    >
      <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="min-w-0 space-y-1.5">
          <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
            Karier &amp; Proyek Freelance · Talent Pool Zyad
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Proyek Tersedia
          </h1>
          <p class="max-w-3xl text-sm text-slate-600 dark:text-slate-300">
            Kesempatan proyek internal perdana dan proyek klien Zyad Cloud. Kompensasi berlaku untuk
            hasil proyek yang mendapatkan nilai QA baik dan benar-benar dapat digunakan.
          </p>
        </div>

        <div class="shrink-0 text-xs font-semibold text-slate-600 tabular-nums dark:text-slate-300">
          Peran Anda:
          <strong class="text-slate-950 dark:text-white">{{ roleInterestLabel(myRole) }}</strong> ·
          {{ PROJECTS.length }} proyek terbuka
        </div>
      </div>
    </section>

    <!-- PROGRESSIVE DISCLOSURE ELIGIBILITY BANNER -->
    <section
      v-if="isEligible"
      data-testid="projects-eligible-banner"
      class="flex flex-col justify-between gap-4 rounded-2xl border border-teal-200/80 bg-teal-50/50 p-5 sm:flex-row sm:items-center dark:border-teal-900/50 dark:bg-teal-950/25"
    >
      <div class="flex items-start gap-3">
        <ShieldCheck class="mt-0.5 size-5 shrink-0 text-[#0D7A70]" aria-hidden="true" />
        <div>
          <p class="text-sm font-bold text-slate-950 dark:text-white">
            Status Talent Pool Aktif · Anda dapat mengajukan minat proyek
          </p>
          <p class="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
            Kapasitas tercatat saat ini:
            <strong class="tabular-nums">{{ masterProfile?.weekly_hours || 10 }} jam/minggu</strong
            >. Pastikan ketersediaan jam dan harapan rate sudah terbaru sebelum mengajukan minat.
          </p>
        </div>
      </div>
      <RouterLink
        :to="{ name: 'talent-rate' }"
        class="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-4 text-xs font-semibold text-[#0D7A70] transition hover:bg-teal-50 dark:border-teal-800 dark:bg-slate-950 dark:text-teal-300"
      >
        <span>Cek Ketersediaan &amp; Rate</span>
        <ArrowRight class="size-3.5" aria-hidden="true" />
      </RouterLink>
    </section>

    <section
      v-else
      data-testid="projects-readiness-banner"
      class="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-950"
    >
      <div
        class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800"
      >
        <div class="flex items-start gap-3">
          <div
            class="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
          >
            <Lock class="size-5" aria-hidden="true" />
          </div>
          <div>
            <h2 class="text-sm font-bold text-slate-950 dark:text-white">
              Pengajuan Minat Terbuka Setelah Lolos Seleksi Talent Pool
            </h2>
            <p class="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Anda tetap dapat mempelajari detail scope, deliverables, dan standar kelayakan QA tiap
              proyek di bawah ini sebagai persiapan asesmen.
            </p>
          </div>
        </div>
        <RouterLink
          :to="{ name: 'talent-status' }"
          class="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-[#0A5378] hover:bg-slate-50 dark:border-slate-700 dark:text-sky-300"
        >
          <span>Lihat Roadmap Seleksi</span>
          <ArrowRight class="size-3.5" aria-hidden="true" />
        </RouterLink>
      </div>

      <div class="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div class="flex items-center gap-2 rounded-xl bg-slate-50/80 p-3 dark:bg-slate-900/60">
          <CheckCircle2 v-if="hasDocs" class="size-4 shrink-0 text-[#0D7A70]" aria-hidden="true" />
          <Circle v-else class="size-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span class="font-medium text-slate-700 dark:text-slate-200">
            Profil &amp; Dokumen KTP/CV {{ hasDocs ? 'Lengkap' : 'Belum Lengkap' }}
          </span>
        </div>
        <div
          class="flex items-center gap-2 rounded-xl bg-slate-50/80 p-3 tabular-nums dark:bg-slate-900/60"
        >
          <CheckCircle2
            v-if="materials.length > 0 && completedModulesCount >= materials.length"
            class="size-4 shrink-0 text-[#0D7A70]"
            aria-hidden="true"
          />
          <Circle v-else class="size-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span class="font-medium text-slate-700 dark:text-slate-200">
            Modul Selesai ({{ completedModulesCount }}/{{ materials.length }})
          </span>
        </div>
        <div
          class="flex items-center gap-2 rounded-xl bg-slate-50/80 p-3 tabular-nums dark:bg-slate-900/60"
        >
          <CheckCircle2
            v-if="gradedTasksCount > 0"
            class="size-4 shrink-0 text-[#0D7A70]"
            aria-hidden="true"
          />
          <Circle v-else class="size-4 shrink-0 text-slate-400" aria-hidden="true" />
          <span class="font-medium text-slate-700 dark:text-slate-200">
            Tugas Dinilai Mentor ({{ gradedTasksCount }})
          </span>
        </div>
        <div class="flex items-center gap-2 rounded-xl bg-slate-50/80 p-3 dark:bg-slate-900/60">
          <Circle class="size-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span class="font-medium text-slate-700 dark:text-slate-200">
            Penetapan Diterima oleh Super Admin
          </span>
        </div>
      </div>
    </section>

    <!-- FILTER & SEARCH TOOLBAR -->
    <section
      class="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-950"
    >
      <div class="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter proyek">
        <button
          v-for="tab in PROJECT_FILTER_TABS"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="filterMode === tab.id"
          class="min-h-9 rounded-xl px-3.5 text-xs font-semibold transition"
          :class="
            filterMode === tab.id
              ? 'bg-[#0A5378] text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
          "
          @click="filterMode = tab.id"
        >
          {{ tab.label }}
        </button>
      </div>

      <div class="relative w-full lg:w-80">
        <Search
          class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          v-model="searchQuery"
          type="search"
          data-testid="projects-search-input"
          placeholder="Cari judul proyek atau tech stack..."
          class="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/80 pr-4 pl-10 text-sm text-slate-900 focus:border-[#0284C7] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />
      </div>
    </section>

    <!-- WIDE PROJECT OPPORTUNITY CARDS -->
    <div
      v-if="filteredProjects.length === 0"
      class="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-950"
    >
      Tidak ada proyek yang sesuai filter atau kata kunci pencarian.
    </div>

    <div v-else class="space-y-4">
      <article
        v-for="project in filteredProjects"
        :key="project.id"
        :data-testid="`project-card-${project.id}`"
        class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition duration-150 hover:border-sky-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-sky-800"
      >
        <div class="p-5 sm:p-6">
          <div class="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <!-- Left: Project Core Info -->
            <div class="min-w-0 flex-1 space-y-2">
              <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span class="font-mono font-bold text-[#0A5378] dark:text-sky-300">{{
                  project.code
                }}</span>
                <span class="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                <span class="font-semibold text-[#0D7A70] dark:text-teal-300">{{
                  project.projectType
                }}</span>
                <span class="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
                <span class="text-slate-600 dark:text-slate-300">{{
                  roleInterestLabel(project.targetRole)
                }}</span>
              </div>

              <h2 class="text-lg font-bold leading-snug text-slate-950 dark:text-white">
                {{ project.title }}
              </h2>

              <p class="max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {{ project.summary }}
              </p>
            </div>

            <!-- Right: Compensation Box -->
            <div
              class="shrink-0 rounded-xl border border-sky-200/70 bg-[#F0F9FF]/70 px-4 py-3.5 lg:w-64 dark:border-sky-900/50 dark:bg-sky-950/35"
            >
              <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Estimasi Kompensasi Lulus QA
              </p>
              <p class="mt-1 text-xl font-bold text-slate-950 tabular-nums dark:text-white">
                {{ formatRupiah(project.compensationEstimate) }}
              </p>
              <p
                class="mt-1 text-[11px] font-semibold text-[#0D7A70] tabular-nums dark:text-teal-300"
              >
                Syarat: Skor QA >= {{ project.minQaScore }} &amp; layak pakai
              </p>
            </div>
          </div>

          <!-- Bottom Bar: Meta + Inline Detail Scope + Apply CTA -->
          <div
            class="mt-5 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 lg:flex-row lg:items-center dark:border-slate-800"
          >
            <div
              class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 tabular-nums dark:text-slate-400"
            >
              <span>Durasi {{ project.durationLabel }}</span>
              <span aria-hidden="true">·</span>
              <span>Slot {{ project.slotsFilled }}/{{ project.slotsTotal }} terisi</span>
              <span aria-hidden="true">·</span>
              <span>Tenggat {{ project.deadlineLabel }}</span>
              <span aria-hidden="true">·</span>
              <span class="font-mono text-slate-700 dark:text-slate-200">{{
                project.stack.join(' · ')
              }}</span>
            </div>

            <div class="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                :data-testid="`project-scope-btn-${project.id}`"
                :aria-expanded="expandedIds.has(project.id)"
                class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                @click="toggleScope(project.id)"
              >
                <span>Detail Scope</span>
                <ChevronUp v-if="expandedIds.has(project.id)" class="size-3.5" aria-hidden="true" />
                <ChevronDown v-else class="size-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                :disabled="!isEligible || hasApplied(project.id)"
                :data-testid="`project-apply-btn-${project.id}`"
                class="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition"
                :class="
                  hasApplied(project.id)
                    ? 'border border-teal-200 bg-teal-50 text-[#0D7A70] dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : isEligible
                      ? 'bg-[#0A5378] text-white hover:bg-[#084260]'
                      : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
                "
                :title="
                  !isEligible
                    ? 'Terbuka setelah status seleksi Anda Diterima di Talent Pool'
                    : undefined
                "
                @click="applyProject(project)"
              >
                <CheckCircle2 v-if="hasApplied(project.id)" class="size-3.5" aria-hidden="true" />
                <Lock v-else-if="!isEligible" class="size-3.5" aria-hidden="true" />
                <Send v-else class="size-3.5" aria-hidden="true" />
                <span>
                  {{
                    hasApplied(project.id)
                      ? 'Minat Terkirim'
                      : isEligible
                        ? 'Ajukan Minat Proyek'
                        : 'Terkunci Sebelum Lolos'
                  }}
                </span>
              </button>
            </div>
          </div>

          <!-- INLINE ACCORDION: DELIVERABLES & QA HANDOVER CRITERIA -->
          <div
            v-if="expandedIds.has(project.id)"
            :data-testid="`project-scope-detail-${project.id}`"
            class="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/75 p-4 md:grid-cols-2 dark:border-slate-800 dark:bg-slate-900/60"
          >
            <div>
              <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
                Deliverables Utama
              </p>
              <ul
                class="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200"
              >
                <li
                  v-for="(d, idx) in project.deliverables"
                  :key="idx"
                  class="flex items-start gap-2"
                >
                  <CheckCircle2
                    class="mt-0.5 size-3.5 shrink-0 text-[#0284C7]"
                    aria-hidden="true"
                  />
                  <span>{{ d }}</span>
                </li>
              </ul>
            </div>

            <div>
              <p
                class="text-xs font-bold tracking-wide text-[#0D7A70] uppercase dark:text-teal-300"
              >
                Kriteria Serah Terima QA
              </p>
              <ul
                class="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200"
              >
                <li
                  v-for="(q, idx) in project.qaHandoverCriteria"
                  :key="idx"
                  class="flex items-start gap-2"
                >
                  <ShieldCheck class="mt-0.5 size-3.5 shrink-0 text-[#0D7A70]" aria-hidden="true" />
                  <span>{{ q }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>
