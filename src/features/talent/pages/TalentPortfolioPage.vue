<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  Award,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FolderGit2,
  Globe,
  Lock,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'
import { useAuthStore } from '@/stores/auth.store'

import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import { roleInterestLabel } from '../utils/format'
import {
  type PortfolioCaseStudy,
  type PortfolioSource,
  careerState,
  ensureCareerStateLoaded,
  persistCareerState,
  toPublicSlug,
} from '../utils/talent-career-state'

const auth = useAuthStore()
const toast = useToast()
const { masterProfile, selectedEntry } = useTalentBatchContext()

watch(
  () => [auth.user?.id, masterProfile.value?.full_name] as const,
  ([uid, name]) => ensureCareerStateLoaded(uid, name),
  { immediate: true },
)

const displayName = computed(
  () => masterProfile.value?.full_name || auth.user?.name || 'Talent Zyad',
)
const displayRole = computed(() =>
  masterProfile.value
    ? roleInterestLabel(masterProfile.value.role_interest)
    : 'Solution Engineer (SA & Builder)',
)
const displayCity = computed(() => masterProfile.value?.city || 'Indonesia')
const displayBio = computed(
  () =>
    masterProfile.value?.experience_summary ||
    'Freelance Solution Engineer & QA terlatih pada analisis kebutuhan, perancangan arsitektur sistem, serta verifikasi kelayakan kualitas proyek.',
)

const publicSlug = computed(() => toPublicSlug(displayName.value))
const publicProfileUrl = computed(() => `https://talent.zyad.online/p/${publicSlug.value}`)

const showPublicPreview = ref(false)
const showAddForm = ref(false)
const addError = ref('')

const customForm = reactive({
  title: '',
  period: '2027',
  roleLabel: 'Solution Engineer (SA & Builder)',
  problemSummary: '',
  solutionSummary: '',
  stackInput: '',
  repoUrl: '',
  liveUrl: '',
})

const publicVisibleItems = computed(() =>
  careerState.portfolioItems.filter((item) => item.isPublic),
)
const verifiedCount = computed(
  () => careerState.portfolioItems.filter((item) => item.source !== 'karya_mandiri').length,
)

function sourceMeta(source: PortfolioSource) {
  if (source === 'proyek_internal') {
    return {
      label: 'Proyek Internal Zyad',
      verified: true,
      accentClass: 'text-[#0A5378] dark:text-sky-300',
      headerClass: 'border-sky-100 bg-[#F0F9FF]/75 dark:border-sky-900/50 dark:bg-sky-950/35',
    }
  }
  if (source === 'gerbang_evaluasi') {
    return {
      label: 'Gerbang Evaluasi',
      verified: true,
      accentClass: 'text-[#0D7A70] dark:text-teal-300',
      headerClass: 'border-teal-100 bg-teal-50/55 dark:border-teal-900/50 dark:bg-teal-950/30',
    }
  }
  return {
    label: 'Karya Mandiri',
    verified: false,
    accentClass: 'text-slate-600 dark:text-slate-300',
    headerClass: 'border-slate-100 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/60',
  }
}

async function copyPublicLink() {
  try {
    await navigator.clipboard.writeText(publicProfileUrl.value)
    toast.success(`Tautan publik ${publicProfileUrl.value} disalin.`)
  } catch {
    toast.success(`Tautan publik: ${publicProfileUrl.value}`)
  }
}

function toggleVisibility(item: PortfolioCaseStudy) {
  item.isPublic = !item.isPublic
  persistCareerState(auth.user?.id)
  toast.success(
    item.isPublic
      ? `"${item.title}" kini tampil di Portofolio Publik.`
      : `"${item.title}" disembunyikan dari Portofolio Publik.`,
  )
}

function submitCustomWork() {
  addError.value = ''
  if (customForm.title.trim().length < 5) {
    addError.value = 'Judul studi kasus minimal 5 karakter.'
    return
  }
  if (
    customForm.problemSummary.trim().length < 10 ||
    customForm.solutionSummary.trim().length < 10
  ) {
    addError.value = 'Jelaskan ringkas masalah dan solusi (minimal 10 karakter masing-masing).'
    return
  }
  const stack = customForm.stackInput
    .split(/[,·]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6)

  const newItem: PortfolioCaseStudy = {
    id: `pf-custom-${Date.now()}`,
    source: 'karya_mandiri',
    period: customForm.period.trim() || '2027',
    roleLabel: customForm.roleLabel,
    qaScore: null,
    title: customForm.title.trim(),
    problemSummary: customForm.problemSummary.trim(),
    solutionSummary: customForm.solutionSummary.trim(),
    highlights: ['Ditambahkan peserta sebagai Karya Mandiri (non-evaluasi Zyad).'],
    stack: stack.length > 0 ? stack : ['Web Application'],
    repoUrl: customForm.repoUrl.trim(),
    liveUrl: customForm.liveUrl.trim(),
    isPublic: true,
  }

  careerState.portfolioItems.unshift(newItem)
  persistCareerState(auth.user?.id)

  customForm.title = ''
  customForm.problemSummary = ''
  customForm.solutionSummary = ''
  customForm.stackInput = ''
  customForm.repoUrl = ''
  customForm.liveUrl = ''
  showAddForm.value = false
  toast.success('Karya Mandiri berhasil ditambahkan ke Portofolio Talent.')
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-portfolio-page">
    <!-- LIGHT ARCHITECTURAL SKY-MINT HERO -->
    <section
      class="rounded-2xl border border-sky-200/70 bg-gradient-to-br from-[#F0F9FF] via-[#F8FCFE] to-[#ECFDF5] p-6 shadow-2xs sm:p-7 dark:border-sky-900/50 dark:from-[#0E1E36] dark:via-[#0F2335] dark:to-[#0C292A]"
    >
      <div class="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="min-w-0 space-y-2">
          <p class="text-xs font-bold tracking-wide text-[#0A5378] uppercase dark:text-sky-300">
            Karier &amp; Proyek Freelance · {{ selectedEntry?.shortLabel || 'Profil Global' }}
          </p>
          <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
            Portofolio Talent
          </h1>
          <p class="text-sm text-slate-600 dark:text-slate-300">
            Etalase studi kasus dan artefak proyek terverifikasi QA untuk ditinjau Project Manager
            maupun klien Zyad Cloud.
          </p>
          <p class="text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
            {{ verifiedCount }} artefak terverifikasi QA · {{ publicVisibleItems.length }} tampil
            publik ·
            <span class="font-mono text-[#0A5378] dark:text-sky-300"
              >talent.zyad.online/p/{{ publicSlug }}</span
            >
          </p>
        </div>

        <div class="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-testid="portfolio-preview-toggle-btn"
            class="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            @click="showPublicPreview = !showPublicPreview"
          >
            <Eye class="size-4 text-[#0284C7]" aria-hidden="true" />
            <span>{{ showPublicPreview ? 'Tutup Pratinjau Publik' : 'Pratinjau Publik' }}</span>
          </button>

          <button
            type="button"
            data-testid="portfolio-copy-link-btn"
            class="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260]"
            @click="copyPublicLink"
          >
            <Copy class="size-3.5" aria-hidden="true" />
            <span>Salin Tautan Publik</span>
          </button>
        </div>
      </div>
    </section>

    <!-- PRIVACY BOUNDARY STRIP (2 COLUMNS) -->
    <section
      aria-label="Batas privasi portofolio publik dan data privat"
      class="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 md:grid-cols-2 dark:border-slate-800 dark:bg-slate-950"
    >
      <div class="flex items-start gap-3">
        <div
          class="grid size-9 shrink-0 place-items-center rounded-xl bg-teal-50 text-[#0D7A70] dark:bg-teal-950/60 dark:text-teal-300"
        >
          <Globe class="size-4" aria-hidden="true" />
        </div>
        <div class="space-y-1">
          <p class="text-xs font-bold text-[#0D7A70] dark:text-teal-300">
            Tampil di Portofolio Publik
          </p>
          <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Nama tampilan, peran utama, bio singkat, keahlian utama dari profil, serta studi kasus
            artefak yang Anda aktifkan sebagai publik.
          </p>
        </div>
      </div>

      <div
        class="flex items-start gap-3 border-t border-slate-100 pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-5 dark:border-slate-800"
      >
        <div
          class="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <Lock class="size-4" aria-hidden="true" />
        </div>
        <div class="space-y-1">
          <p class="text-xs font-bold text-slate-900 dark:text-white">
            Tetap Privat (Tidak Pernah Ditampilkan ke Klien)
          </p>
          <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Nomor WhatsApp pribadi, dokumen KTP, ekspektasi Rate Freelance, dan Rekening Bank hanya
            diakses oleh Anda dan Super Admin.
          </p>
        </div>
      </div>
    </section>

    <!-- INLINE PUBLIC PREVIEW PANEL (NO MODAL) -->
    <section
      v-if="showPublicPreview"
      data-testid="portfolio-public-preview"
      class="rounded-2xl border border-sky-200 bg-[#F8FCFE] p-6 dark:border-sky-900/60 dark:bg-slate-900/80"
    >
      <div
        class="flex flex-wrap items-center justify-between gap-3 border-b border-sky-200/70 pb-4 dark:border-slate-800"
      >
        <div>
          <p class="text-xs font-bold tracking-wide text-[#0284C7] uppercase dark:text-sky-300">
            Mode Pratinjau Klien &amp; Project Manager
          </p>
          <h2 class="mt-0.5 text-lg font-bold text-slate-950 dark:text-white">
            {{ displayName }} · {{ displayRole }}
          </h2>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {{ displayCity }} · {{ publicVisibleItems.length }} studi kasus ditampilkan · Kontak
            &amp; rate disembunyikan
          </p>
        </div>
        <button
          type="button"
          class="inline-flex min-h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          @click="showPublicPreview = false"
        >
          <X class="size-3.5" aria-hidden="true" />
          <span>Tutup Pratinjau</span>
        </button>
      </div>

      <p class="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
        {{ displayBio }}
      </p>

      <div
        class="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300"
      >
        <span class="font-bold text-slate-900 dark:text-white">Keahlian Utama:</span>
        <span>{{
          careerState.skills
            .slice(0, 6)
            .map((s) => s.name)
            .join(' · ')
        }}</span>
      </div>

      <div class="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <div
          v-for="item in publicVisibleItems"
          :key="`prev-${item.id}`"
          class="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"
        >
          <p class="text-xs font-semibold text-[#0A5378] dark:text-sky-300">
            {{ sourceMeta(item.source).label }}
            <template v-if="item.qaScore !== null"> · Skor QA {{ item.qaScore }}/100</template>
          </p>
          <p class="mt-1 text-sm font-bold text-slate-950 dark:text-white">{{ item.title }}</p>
          <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {{ item.stack.join(' · ') }}
          </p>
        </div>
      </div>
    </section>

    <!-- SECTION TOOLBAR + INLINE ADD CUSTOM WORK FORM -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-base font-bold text-slate-950 dark:text-white">
          Daftar Studi Kasus &amp; Artefak Proyek
        </h2>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Artefak lulus QA Zyad tampil dengan penanda terverifikasi mentor. Anda juga dapat
          menambahkan Karya Mandiri.
        </p>
      </div>
      <div class="flex items-center gap-2">
        <RouterLink
          :to="{ name: 'talent-profile' }"
          class="inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          Edit Bio &amp; Peran
        </RouterLink>
        <button
          type="button"
          data-testid="portfolio-add-custom-btn"
          class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260]"
          @click="showAddForm = !showAddForm"
        >
          <Plus class="size-4" aria-hidden="true" />
          <span>Tambah Karya Mandiri</span>
        </button>
      </div>
    </div>

    <!-- INLINE ADD KARYA MANDIRI FORM -->
    <form
      v-if="showAddForm"
      data-testid="portfolio-custom-form"
      class="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-950"
      @submit.prevent="submitCustomWork"
    >
      <div
        class="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800"
      >
        <div>
          <h3 class="text-sm font-bold text-slate-950 dark:text-white">Tambah Karya Mandiri</h3>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Karya eksternal otomatis diberi label <strong>Karya Mandiri</strong> (terpisah dari
            proyek terverifikasi QA Zyad).
          </p>
        </div>
        <button
          type="button"
          aria-label="Tutup form"
          class="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          @click="showAddForm = false"
        >
          <X class="size-4" aria-hidden="true" />
        </button>
      </div>

      <p
        v-if="addError"
        role="alert"
        class="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
      >
        {{ addError }}
      </p>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div class="md:col-span-2">
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >Judul Studi Kasus *</label
          >
          <input
            v-model="customForm.title"
            type="text"
            data-testid="custom-work-title"
            placeholder="Contoh: Sistem Inventori Gudang Berbasis Vue & PostgreSQL"
            class="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >Peran</label
          >
          <select
            v-model="customForm.roleLabel"
            class="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="Solution Engineer (SA & Builder)">
              Solution Engineer (SA &amp; Builder)
            </option>
            <option value="QA (Quality Assurance)">QA (Quality Assurance)</option>
          </select>
        </div>
      </div>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >Ringkasan Masalah *</label
          >
          <textarea
            v-model="customForm.problemSummary"
            rows="2"
            data-testid="custom-work-problem"
            placeholder="Masalah operasional atau teknis apa yang diselesaikan?"
            class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >Pendekatan &amp; Solusi *</label
          >
          <textarea
            v-model="customForm.solutionSummary"
            rows="2"
            data-testid="custom-work-solution"
            placeholder="Arsitektur, implementasi, atau strategi pengujian yang diterapkan?"
            class="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >Tech Stack (pisah koma)</label
          >
          <input
            v-model="customForm.stackInput"
            type="text"
            placeholder="Vue 3, TypeScript, PostgreSQL"
            class="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >Tautan Repositori</label
          >
          <input
            v-model="customForm.repoUrl"
            type="url"
            placeholder="https://github.com/..."
            class="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 dark:text-slate-200"
            >Tautan Live Preview</label
          >
          <input
            v-model="customForm.liveUrl"
            type="url"
            placeholder="https://..."
            class="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div class="flex justify-end gap-2">
        <button
          type="button"
          class="min-h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          @click="showAddForm = false"
        >
          Batal
        </button>
        <button
          type="submit"
          data-testid="custom-work-submit-btn"
          class="min-h-10 rounded-xl bg-[#0A5378] px-5 text-xs font-semibold text-white hover:bg-[#084260]"
        >
          Simpan Karya Mandiri
        </button>
      </div>
    </form>

    <!-- 2-COLUMN WIDE CASE STUDY GRID (NO GENERIC THUMBNAILS) -->
    <div class="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <article
        v-for="item in careerState.portfolioItems"
        :key="item.id"
        :data-testid="`portfolio-card-${item.id}`"
        class="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition duration-150 hover:border-sky-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-sky-800"
      >
        <div>
          <!-- Typographic Architectural Top Header Strip -->
          <div
            class="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5"
            :class="sourceMeta(item.source).headerClass"
          >
            <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span
                class="inline-flex items-center gap-1 font-bold"
                :class="sourceMeta(item.source).accentClass"
              >
                <ShieldCheck
                  v-if="sourceMeta(item.source).verified"
                  class="size-3.5"
                  aria-hidden="true"
                />
                <span>{{ sourceMeta(item.source).label }}</span>
              </span>
              <span class="text-slate-300 dark:text-slate-600" aria-hidden="true">·</span>
              <span class="font-medium text-slate-600 tabular-nums dark:text-slate-300">{{
                item.period
              }}</span>
            </div>

            <span
              v-if="item.qaScore !== null"
              class="inline-flex items-center gap-1 text-xs font-bold text-[#0D7A70] tabular-nums dark:text-teal-300"
            >
              <Award class="size-3.5" aria-hidden="true" />
              <span>Skor QA {{ item.qaScore }}/100</span>
            </span>
            <span v-else class="text-xs font-medium text-slate-500 dark:text-slate-400">
              Non-Verifikasi Zyad
            </span>
          </div>

          <!-- Card Content -->
          <div class="space-y-3.5 p-5">
            <div>
              <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {{ item.roleLabel }}
              </p>
              <h3 class="mt-1 text-base font-bold leading-snug text-slate-950 dark:text-white">
                {{ item.title }}
              </h3>
            </div>

            <div
              class="grid grid-cols-1 gap-3 rounded-xl bg-slate-50/75 p-3.5 text-xs leading-relaxed sm:grid-cols-2 dark:bg-slate-900/60"
            >
              <div>
                <p class="font-bold text-slate-800 dark:text-slate-100">Masalah</p>
                <p class="mt-1 text-slate-600 dark:text-slate-300">{{ item.problemSummary }}</p>
              </div>
              <div>
                <p class="font-bold text-slate-800 dark:text-slate-100">Solusi</p>
                <p class="mt-1 text-slate-600 dark:text-slate-300">{{ item.solutionSummary }}</p>
              </div>
            </div>

            <ul class="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
              <li v-for="(hl, idx) in item.highlights" :key="idx" class="flex items-start gap-2">
                <CheckCircle2 class="mt-0.5 size-3.5 shrink-0 text-[#0D7A70]" aria-hidden="true" />
                <span>{{ hl }}</span>
              </li>
            </ul>

            <p class="font-mono text-xs text-slate-500 dark:text-slate-400">
              {{ item.stack.join(' · ') }}
            </p>
          </div>
        </div>

        <!-- Bottom-Aligned Action Footer -->
        <div
          class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3.5 dark:border-slate-800"
        >
          <div class="flex flex-wrap items-center gap-2">
            <a
              v-if="item.repoUrl"
              :href="item.repoUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FolderGit2 class="size-3.5 text-[#0A5378] dark:text-sky-300" aria-hidden="true" />
              <span>Repositori</span>
            </a>
            <a
              v-if="item.liveUrl"
              :href="item.liveUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ExternalLink class="size-3.5 text-[#0284C7]" aria-hidden="true" />
              <span>Live Preview</span>
            </a>
          </div>

          <button
            type="button"
            :data-testid="`portfolio-vis-btn-${item.id}`"
            :aria-pressed="item.isPublic"
            class="inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition"
            :class="
              item.isPublic
                ? 'border-teal-200 bg-teal-50/80 text-[#0D7A70] hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
            "
            @click="toggleVisibility(item)"
          >
            <Eye v-if="item.isPublic" class="size-3.5" aria-hidden="true" />
            <EyeOff v-else class="size-3.5" aria-hidden="true" />
            <span>{{ item.isPublic ? 'Tampil Publik' : 'Disembunyikan' }}</span>
          </button>
        </div>
      </article>
    </div>
  </div>
</template>
