<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ExternalLink, FolderGit2, Plus, X } from 'lucide-vue-next'

import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useToast } from '@/components/ui/toast'
import { useConfirm } from '@/components/ui/useConfirm'
import { useAuthStore } from '@/stores/auth.store'

import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import {
  type PortfolioCaseStudy,
  careerState,
  ensureCareerStateLoaded,
  persistCareerState,
} from '../utils/talent-career-state'

const auth = useAuthStore()
const toast = useToast()
const { dialog, ask, answer } = useConfirm()
const { masterProfile } = useTalentBatchContext()

watch(
  () => [auth.user?.id] as const,
  ([uid]) => ensureCareerStateLoaded(uid),
  { immediate: true },
)

const portfolioUrl = computed(() => {
  const url = masterProfile.value?.portfolio_url?.trim() ?? ''
  return /^https?:\/\//i.test(url) ? url : ''
})

const showAddForm = ref(false)
const addError = ref('')

const customForm = reactive({
  title: '',
  period: String(new Date().getFullYear()),
  roleLabel: 'Solution Engineer (SA & Builder)',
  problemSummary: '',
  solutionSummary: '',
  stackInput: '',
  repoUrl: '',
  liveUrl: '',
})

function isHttpUrl(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value)
}

async function removeItem(item: PortfolioCaseStudy) {
  const ok = await ask({
    title: `Hapus "${item.title}"?`,
    message: 'Karya ini hanya tersimpan di browser ini dan tidak bisa dikembalikan.',
    confirmLabel: 'Hapus',
    tone: 'danger',
  })
  if (!ok) return
  careerState.portfolioItems = careerState.portfolioItems.filter((p) => p.id !== item.id)
  persistCareerState(auth.user?.id)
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
  if ([customForm.repoUrl, customForm.liveUrl].some((u) => u.trim() && !isHttpUrl(u.trim()))) {
    addError.value = 'Tautan harus diawali http:// atau https://.'
    return
  }
  const stack = customForm.stackInput
    .split(/[,·]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6)

  const newItem: PortfolioCaseStudy = {
    id: `pf-custom-${Date.now()}`,
    period: customForm.period.trim(),
    roleLabel: customForm.roleLabel,
    title: customForm.title.trim(),
    problemSummary: customForm.problemSummary.trim(),
    solutionSummary: customForm.solutionSummary.trim(),
    stack,
    repoUrl: customForm.repoUrl.trim(),
    liveUrl: customForm.liveUrl.trim(),
  }

  careerState.portfolioItems.unshift(newItem)
  if (!persistCareerState(auth.user?.id)) {
    careerState.portfolioItems.shift()
    addError.value = 'Browser menolak menyimpan data. Periksa pengaturan penyimpanan situs.'
    return
  }

  customForm.title = ''
  customForm.problemSummary = ''
  customForm.solutionSummary = ''
  customForm.stackInput = ''
  customForm.repoUrl = ''
  customForm.liveUrl = ''
  showAddForm.value = false
  toast.success('Karya disimpan di browser ini.')
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-portfolio-page">
    <header>
      <h1 class="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl dark:text-white">
        Portofolio Talent
      </h1>
      <p class="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
        Tautan portofolio yang dilihat tim, dan catatan karya pribadi Anda.
      </p>
    </header>

    <section
      class="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-950"
    >
      <div class="min-w-0">
        <h2 class="text-base font-bold text-slate-950 dark:text-white">Tautan portofolio</h2>
        <a
          v-if="portfolioUrl"
          :href="portfolioUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="mt-1 inline-flex max-w-full items-center gap-1.5 text-sm font-semibold break-all text-[#0369A1] hover:underline dark:text-sky-300"
        >
          {{ portfolioUrl }}
          <ExternalLink class="size-3.5 shrink-0" aria-hidden="true" />
        </a>
        <p v-else class="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Belum diisi. Tambahkan lewat data diri agar tim bisa melihat karya Anda.
        </p>
      </div>
      <RouterLink
        :to="{ name: 'talent-profile' }"
        class="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-900"
      >
        {{ portfolioUrl ? 'Ubah tautan' : 'Isi tautan' }}
      </RouterLink>
    </section>

    <!-- SECTION TOOLBAR + INLINE ADD CUSTOM WORK FORM -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-base font-bold text-slate-950 dark:text-white">Karya mandiri</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400">
          Baru tersimpan di browser ini dan belum terlihat oleh tim.
        </p>
      </div>
      <div class="flex items-center gap-2">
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
            Isi singkat saja: masalahnya apa dan bagaimana Anda menyelesaikannya.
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

    <p
      v-if="careerState.portfolioItems.length === 0 && !showAddForm"
      class="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300"
    >
      Belum ada karya. Pakai tombol Tambah Karya Mandiri untuk mencatat yang pertama.
    </p>

    <div v-else class="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <article
        v-for="item in careerState.portfolioItems"
        :key="item.id"
        :data-testid="`portfolio-card-${item.id}`"
        class="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white transition duration-150 hover:border-sky-300 dark:border-slate-800 dark:bg-slate-950 dark:hover:border-sky-800"
      >
        <div>
          <!-- Card Content -->
          <div class="space-y-3.5 p-5">
            <div>
              <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {{ item.roleLabel }}<template v-if="item.period"> · {{ item.period }}</template>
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

            <p
              v-if="item.stack.length"
              class="font-mono text-xs text-slate-500 dark:text-slate-400"
            >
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
            :aria-label="`Hapus ${item.title}`"
            class="inline-flex min-h-9 items-center rounded-xl px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
            @click="removeItem(item)"
          >
            Hapus
          </button>
        </div>
      </article>
    </div>
    <ConfirmDialog v-bind="dialog" @confirm="answer(true)" @cancel="answer(false)" />
  </div>
</template>
