<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileText,
  History,
  Lock,
  Megaphone,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Video,
  X,
} from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'
import { useAuthStore } from '@/stores/auth.store'

import { talentApi } from '../api/talent.api'
import { useMyBatchContentQuery } from '../api/talent.queries'
import AccessLockedCard from '../components/AccessLockedCard.vue'
import { useTalentBatchContext } from '../composables/useTalentBatchContext'
import type { BatchMaterial, BatchRoleScope } from '../types'
import { formatDateShort } from '../utils/format'
import { readCompletedMaterialIds, writeCompletedMaterialIds } from '../utils/talent-local-state'

interface WeekGroup {
  key: string
  label: string
  indexNumber: string
  materials: BatchMaterial[]
  completedCount: number
}

const router = useRouter()
const auth = useAuthStore()
const toast = useToast()
const { contentBatchId, selectedEntry, masterProfile, openReenroll, selectBatch, access } =
  useTalentBatchContext()

const batchId = computed(() => selectedEntry.value?.batch.id ?? '')
const batchContentQuery = useMyBatchContentQuery(() => contentBatchId.value)

const materials = computed(() => batchContentQuery.data.value?.materials ?? [])
const tasks = computed(() => batchContentQuery.data.value?.tasks ?? [])
// The feed also carries peer posts; only official ones belong here.
const announcements = computed(() =>
  (batchContentQuery.data.value?.announcements ?? []).filter(
    (a) => !a.category || a.category === 'pengumuman',
  ),
)

const isLocked = computed(() => Boolean(selectedEntry.value?.isProgramLocked))
const isReadOnlyHistory = computed(() => Boolean(selectedEntry.value?.isHistory))
const lockedApplication = computed(() => {
  const app = selectedEntry.value?.application
  return app && access.value.material_phases.length === 0 ? app : null
})

// =========================================================================
// LOCAL STUDY PROGRESS (persisted per user + batch)
// =========================================================================
const completedIds = ref<Set<string>>(new Set())

const progressStorageKey = computed(() => {
  const uid = auth.user?.id || 'guest'
  const bid = batchId.value || 'none'
  return `zyad_talent_curriculum_done:${uid}:${bid}`
})

function loadCompletedIds() {
  completedIds.value = readCompletedMaterialIds(auth.user?.id, batchId.value)
}

function saveCompletedIds() {
  writeCompletedMaterialIds(auth.user?.id, batchId.value, completedIds.value)
}

watch(progressStorageKey, loadCompletedIds, { immediate: true })

function isCompleted(materialId: string): boolean {
  return completedIds.value.has(materialId)
}

function toggleCompleted(materialId: string) {
  if (isReadOnlyHistory.value) return
  const next = new Set(completedIds.value)
  const order = getMaterialOrderNumber(materialId)
  if (next.has(materialId)) {
    next.delete(materialId)
    toast.success(`Penandaan selesai Modul ${order} dibatalkan.`)
  } else {
    next.add(materialId)
    toast.success(`Modul ${order} ditandai selesai dipelajari.`)
  }
  completedIds.value = next
  saveCompletedIds()
}

// =========================================================================
// SUMMARY METRICS & NEXT MODULE
// =========================================================================
const totalMaterials = computed(() => materials.value.length)
const pdfCount = computed(() => materials.value.filter((m) => m.has_pdf).length)
const videoCount = computed(() => materials.value.filter((m) => Boolean(m.video_url)).length)

const validCompletedCount = computed(() => {
  const ids = new Set(materials.value.map((m) => m.id))
  let count = 0
  for (const id of completedIds.value) {
    if (ids.has(id)) count += 1
  }
  return count
})

const progressPercent = computed(() => {
  if (totalMaterials.value === 0) return 0
  return Math.round((validCompletedCount.value / totalMaterials.value) * 100)
})

const nextRecommendedMaterial = computed<BatchMaterial | null>(() => {
  if (materials.value.length === 0) return null
  const firstUnread = materials.value.find((m) => !completedIds.value.has(m.id))
  return firstUnread ?? materials.value[0] ?? null
})

// =========================================================================
// FILTERS & WEEK GROUPING
// =========================================================================
const searchQuery = ref('')
const selectedWeek = ref<string>('all')
const selectedRole = ref<'all' | BatchRoleScope>('all')
const statusFilter = ref<'all' | 'pending' | 'done'>('all')

function normalizeWeekLabel(label: string): string {
  const trimmed = label.trim()
  return trimmed || 'Modul Umum'
}

const availableWeeks = computed(() => {
  const counts = new Map<string, number>()
  const order: string[] = []
  for (const mat of materials.value) {
    const label = normalizeWeekLabel(mat.week_label)
    if (!counts.has(label)) {
      order.push(label)
    }
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return order.map((label) => ({
    label,
    count: counts.get(label) ?? 0,
  }))
})

const hasActiveFilters = computed(
  () =>
    searchQuery.value.trim().length > 0 ||
    selectedWeek.value !== 'all' ||
    selectedRole.value !== 'all' ||
    statusFilter.value !== 'all',
)

function resetFilters() {
  searchQuery.value = ''
  selectedWeek.value = 'all'
  selectedRole.value = 'all'
  statusFilter.value = 'all'
}

const filteredMaterials = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return materials.value.filter((mat) => {
    const week = normalizeWeekLabel(mat.week_label)
    if (selectedWeek.value !== 'all' && week !== selectedWeek.value) return false
    if (selectedRole.value !== 'all' && mat.role_scope !== selectedRole.value) return false
    if (statusFilter.value === 'done' && !isCompleted(mat.id)) return false
    if (statusFilter.value === 'pending' && isCompleted(mat.id)) return false
    if (q) {
      const hay =
        `${mat.title} ${mat.description} ${mat.week_label} ${mat.pdf_file_name}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})

const groupedWeeks = computed<WeekGroup[]>(() => {
  const map = new Map<string, BatchMaterial[]>()
  const order: string[] = []
  for (const mat of filteredMaterials.value) {
    const key = normalizeWeekLabel(mat.week_label)
    if (!map.has(key)) {
      order.push(key)
      map.set(key, [])
    }
    map.get(key)?.push(mat)
  }
  return order.map((label, idx) => {
    const items = map.get(label) ?? []
    const doneCount = items.filter((item) => isCompleted(item.id)).length
    return {
      key: label,
      label,
      indexNumber: String(idx + 1).padStart(2, '0'),
      materials: items,
      completedCount: doneCount,
    }
  })
})

// =========================================================================
// FORMATTING HELPERS
// =========================================================================
function roleScopeMeta(scope: BatchRoleScope) {
  if (scope === 'solution_engineer') {
    return {
      label: 'Solution Engineer (SA & Builder)',
      badgeClass:
        'bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800',
    }
  }
  if (scope === 'qa') {
    return {
      label: 'QA (Quality Assurance)',
      badgeClass:
        'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800',
    }
  }
  return {
    label: 'Semua Peran',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-700',
  }
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function getMaterialOrderNumber(materialId: string): string {
  const idx = materials.value.findIndex((m) => m.id === materialId)
  return idx >= 0 ? String(idx + 1).padStart(2, '0') : '01'
}

function parseEmbedVideoUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase()
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v')
      if (v) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v)}`
      if (parsed.pathname.startsWith('/embed/')) {
        return `https://www.youtube-nocookie.com${parsed.pathname}`
      }
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0]
      if (id) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`
    }
    if (host === 'vimeo.com') {
      const id = parsed.pathname.replace(/^\//, '').split('/')[0]
      if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`
    }
  } catch {
    return null
  }
  return null
}

// =========================================================================
// DIRECT PDF DOWNLOAD
// =========================================================================
const downloadingPdfId = ref<string | null>(null)
const downloadError = ref('')

async function handleDownloadPdf(mat: BatchMaterial) {
  if (!mat.has_pdf) return
  downloadingPdfId.value = mat.id
  downloadError.value = ''
  try {
    const blob = await talentApi.downloadMyMaterialPdf(mat.id)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = mat.pdf_file_name || `${mat.title}.pdf`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
  } catch {
    downloadError.value = `Gagal mengunduh PDF "${mat.title}". Silakan coba lagi.`
  } finally {
    downloadingPdfId.value = null
  }
}

// =========================================================================
// INLINE PDF READER & MODULE PREVIEW MODAL
// =========================================================================
const activeMaterial = ref<BatchMaterial | null>(null)
const readerTab = ref<'pdf' | 'video'>('pdf')
const readerPdfUrl = ref('')
const readerLoading = ref(false)
const readerError = ref('')
let readerRequestSeq = 0

function revokeReaderPdfUrl() {
  if (readerPdfUrl.value) {
    URL.revokeObjectURL(readerPdfUrl.value)
    readerPdfUrl.value = ''
  }
}

async function openMaterialReader(mat: BatchMaterial, preferredTab?: 'pdf' | 'video') {
  activeMaterial.value = mat
  readerError.value = ''
  revokeReaderPdfUrl()

  if (preferredTab === 'video' && mat.video_url) {
    readerTab.value = 'video'
  } else if (mat.has_pdf) {
    readerTab.value = 'pdf'
  } else if (mat.video_url) {
    readerTab.value = 'video'
  } else {
    readerTab.value = 'pdf'
  }

  if (mat.has_pdf) {
    await loadReaderPdf(mat)
  }
}

async function loadReaderPdf(mat: BatchMaterial) {
  const seq = ++readerRequestSeq
  readerLoading.value = true
  readerError.value = ''
  revokeReaderPdfUrl()
  try {
    const blob = await talentApi.downloadMyMaterialPdf(mat.id)
    if (seq !== readerRequestSeq || activeMaterial.value?.id !== mat.id) {
      return
    }
    const pdfBlob =
      blob.type === 'application/pdf' ? blob : new Blob([blob], { type: 'application/pdf' })
    readerPdfUrl.value = URL.createObjectURL(pdfBlob)
  } catch {
    if (seq === readerRequestSeq) {
      readerError.value =
        'Dokumen PDF belum bisa dimuat di pratinjau. Anda tetap dapat mengunduhnya langsung.'
    }
  } finally {
    if (seq === readerRequestSeq) {
      readerLoading.value = false
    }
  }
}

function closeMaterialReader() {
  readerRequestSeq += 1
  activeMaterial.value = null
  readerLoading.value = false
  readerError.value = ''
  revokeReaderPdfUrl()
}

const activeMaterialIndex = computed(() => {
  if (!activeMaterial.value) return -1
  return materials.value.findIndex((m) => m.id === activeMaterial.value?.id)
})

const prevMaterial = computed<BatchMaterial | null>(() => {
  const idx = activeMaterialIndex.value
  return idx > 0 ? (materials.value[idx - 1] ?? null) : null
})

const nextMaterial = computed<BatchMaterial | null>(() => {
  const idx = activeMaterialIndex.value
  return idx >= 0 && idx < materials.value.length - 1 ? (materials.value[idx + 1] ?? null) : null
})

const activeEmbedVideoUrl = computed(() =>
  activeMaterial.value?.video_url ? parseEmbedVideoUrl(activeMaterial.value.video_url) : null,
)

function openPdfInNewTab() {
  if (!readerPdfUrl.value) return
  window.open(readerPdfUrl.value, '_blank', 'noopener,noreferrer')
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && activeMaterial.value) {
    closeMaterialReader()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
  revokeReaderPdfUrl()
})

// =========================================================================
// RELATED TASKS SUMMARY & ENROLL ACTION
// =========================================================================
const assignmentCount = computed(() => tasks.value.filter((t) => t.kind === 'assignment').length)
const questionnaireCount = computed(
  () => tasks.value.filter((t) => t.kind === 'questionnaire').length,
)
const requirementCount = computed(
  () => tasks.value.filter((t) => t.kind === 'project_requirement').length,
)
const pinnedAnnouncement = computed(
  () => announcements.value.find((a) => a.is_pinned) ?? announcements.value[0] ?? null,
)

function handleEnroll() {
  const target = selectedEntry.value
  if (!target) return
  selectBatch(target.batch.id)
  if (masterProfile.value) {
    openReenroll(target.batch.id)
  } else {
    void router.push({ name: 'talent-onboarding' })
  }
}
</script>

<template>
  <div class="w-full space-y-6 pb-14" data-testid="talent-curriculum-page">
    <!-- =============================================================== -->
    <!-- HERO BANNER + STUDY PROGRESS PANEL                              -->
    <!-- =============================================================== -->
    <section
      class="overflow-hidden rounded-3xl border border-sky-200/80 bg-gradient-to-br from-white via-[#F0F9FF] to-[#ECFEFF] text-slate-900 shadow-xs dark:border-slate-800 dark:from-[#0F172A] dark:via-[#111C33] dark:to-[#0C292E] dark:text-white"
    >
      <div
        class="h-1.5 w-full bg-gradient-to-r from-[#0284C7] via-[#0EA5E9] to-[#14B8A6]"
        aria-hidden="true"
      />
      <div
        class="grid grid-cols-1 gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center"
      >
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <span
              class="inline-flex max-w-full items-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50 px-3 py-1 text-xs font-bold text-[#0369A1] dark:border-sky-800 dark:bg-sky-950/70 dark:text-sky-200"
            >
              <BookOpen class="size-3.5 shrink-0" aria-hidden="true" />
              <span class="truncate">{{
                selectedEntry?.batch.title || 'Bootcamp Zero to Project'
              }}</span>
            </span>
            <span
              v-if="isLocked"
              class="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200"
            >
              <Lock class="size-3.5" aria-hidden="true" />
              Terkunci Sebelum Enroll
            </span>
            <span
              v-else-if="isReadOnlyHistory"
              class="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <History class="size-3.5" aria-hidden="true" />
              Mode Arsip (Read-Only)
            </span>
          </div>

          <h1
            class="mt-3 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl dark:text-white"
          >
            Kurikulum &amp; Materi Pembelajaran
          </h1>
          <p class="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Pelajari modul PDF dan tautan video secara bertahap per minggu, baca langsung di portal
            atau unduh untuk belajar offline, lalu tandai modul yang sudah selesai Anda pahami.
          </p>

          <div
            v-if="!isLocked && totalMaterials > 0"
            class="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold"
          >
            <span
              class="rounded-full border border-slate-200/90 bg-white/90 px-3 py-1 text-slate-800 tabular-nums dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-100"
            >
              {{ totalMaterials }} Modul Tayang
            </span>
            <span
              v-if="pdfCount > 0"
              class="rounded-full border border-sky-200/90 bg-white/90 px-3 py-1 text-[#0369A1] tabular-nums dark:border-sky-800/80 dark:bg-slate-900/70 dark:text-sky-300"
            >
              {{ pdfCount }} Dokumen PDF
            </span>
            <span
              v-if="videoCount > 0"
              class="rounded-full border border-indigo-200/90 bg-white/90 px-3 py-1 text-indigo-700 tabular-nums dark:border-indigo-800/80 dark:bg-slate-900/70 dark:text-indigo-300"
            >
              {{ videoCount }} Tautan Video
            </span>
            <span
              class="rounded-full border border-teal-200/90 bg-white/90 px-3 py-1 text-teal-800 tabular-nums dark:border-teal-800/80 dark:bg-slate-900/70 dark:text-teal-300"
            >
              {{ availableWeeks.length }} Kelompok Minggu
            </span>
          </div>
        </div>

        <!-- Right Progress Card (Focal Action) -->
        <div
          v-if="!isLocked && !lockedApplication"
          class="min-w-0 rounded-2xl border border-sky-200/80 bg-white/95 p-4 shadow-xs sm:p-5 dark:border-slate-700/80 dark:bg-slate-900/85"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold text-slate-600 dark:text-slate-300">
              Progres Belajar Mandiri
            </span>
            <span class="text-lg font-extrabold text-[#0369A1] tabular-nums dark:text-sky-300">
              {{ progressPercent }}%
            </span>
          </div>

          <div
            class="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            role="progressbar"
            :aria-valuenow="progressPercent"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="Progres penyelesaian modul"
          >
            <div
              class="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-[#14B8A6] transition-all duration-300"
              :style="{ width: `${progressPercent}%` }"
            />
          </div>

          <p class="mt-2 text-xs text-slate-600 tabular-nums dark:text-slate-300">
            <template v-if="totalMaterials > 0">
              {{ validCompletedCount }} dari {{ totalMaterials }} modul ditandai selesai
            </template>
            <template v-else> Menunggu modul diterbitkan mentor </template>
          </p>

          <button
            v-if="nextRecommendedMaterial"
            type="button"
            data-testid="resume-next-material-btn"
            class="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0369A1] px-4 text-sm font-bold text-white shadow-xs transition hover:bg-[#075985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
            @click="openMaterialReader(nextRecommendedMaterial)"
          >
            <Eye class="size-4 shrink-0" aria-hidden="true" />
            <span class="truncate">
              {{
                validCompletedCount === totalMaterials
                  ? `Buka Lagi: ${nextRecommendedMaterial.title}`
                  : `Mulai: ${nextRecommendedMaterial.title}`
              }}
            </span>
          </button>
        </div>
      </div>
    </section>

    <!-- =============================================================== -->
    <!-- LOCKED STATE (UNENROLLED BATCH)                                 -->
    <!-- =============================================================== -->
    <section
      v-if="isLocked && selectedEntry"
      data-testid="curriculum-locked-state"
      class="rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-950"
    >
      <div
        class="mx-auto grid size-14 place-items-center rounded-2xl bg-sky-50 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
      >
        <Lock class="size-6" aria-hidden="true" />
      </div>
      <h2 class="mt-4 text-lg font-extrabold text-gray-900 dark:text-white">
        Daftar {{ selectedEntry.shortLabel }} untuk Membuka Kurikulum &amp; Materi
      </h2>
      <p class="mx-auto mt-1.5 max-w-lg text-sm text-gray-600 dark:text-gray-400">
        Periode {{ selectedEntry.batch.title }} belum aktif di akun Anda. Selesaikan konfirmasi
        singkat untuk mengakses seluruh modul PDF dan video pembelajaran tanpa registrasi ulang.
      </p>
      <button
        type="button"
        class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-6 text-sm font-bold text-white shadow-xs hover:bg-[#075985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0369A1]"
        @click="handleEnroll"
      >
        <span>Daftar {{ selectedEntry.shortLabel }}</span>
        <ArrowRight class="size-4" aria-hidden="true" />
      </button>
    </section>

    <AccessLockedCard
      v-else-if="lockedApplication"
      title="Materi terkunci"
      :application="lockedApplication"
    />

    <!-- =============================================================== -->
    <!-- MAIN CURRICULUM WORKSPACE                                       -->
    <!-- =============================================================== -->
    <template v-else>
      <!-- Read-only History Notice -->
      <div
        v-if="isReadOnlyHistory && selectedEntry"
        class="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200"
      >
        Anda sedang membuka arsip {{ selectedEntry.shortLabel }} ({{ selectedEntry.badgeLabel }}).
        Materi tetap dapat dibaca atau diunduh sebagai referensi, namun penandaan progres tidak
        diubah pada periode arsip.
      </div>

      <!-- Download Error Banner -->
      <div
        v-if="downloadError"
        role="alert"
        class="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
      >
        <div class="flex items-center gap-2">
          <AlertCircle class="size-4 shrink-0" aria-hidden="true" />
          <span>{{ downloadError }}</span>
        </div>
        <button
          type="button"
          class="inline-flex min-h-9 items-center rounded-lg px-2 text-red-700 hover:bg-red-100 dark:text-red-200 dark:hover:bg-red-900/50"
          aria-label="Tutup pesan kesalahan"
          @click="downloadError = ''"
        >
          <X class="size-4" aria-hidden="true" />
        </button>
      </div>

      <!-- LOADING STATE -->
      <div
        v-if="batchContentQuery.isPending.value"
        aria-busy="true"
        aria-label="Memuat daftar modul pembelajaran"
        class="space-y-5"
      >
        <div
          class="h-24 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
        />
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          <div
            v-for="idx in 6"
            :key="idx"
            class="h-64 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
          />
        </div>
      </div>

      <!-- ERROR STATE -->
      <section
        v-else-if="batchContentQuery.isError.value"
        role="alert"
        class="rounded-3xl border border-red-200 bg-white p-8 text-center dark:border-red-900/50 dark:bg-gray-950"
      >
        <div
          class="mx-auto grid size-12 place-items-center rounded-2xl bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300"
        >
          <AlertCircle class="size-6" aria-hidden="true" />
        </div>
        <h2 class="mt-3 text-base font-extrabold text-gray-900 dark:text-white">
          Gagal Memuat Kurikulum &amp; Materi
        </h2>
        <p class="mx-auto mt-1 max-w-md text-sm text-gray-600 dark:text-gray-400">
          Koneksi ke server sempat terganggu saat mengambil daftar modul batch ini.
        </p>
        <button
          type="button"
          class="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-sm font-bold text-white hover:bg-[#075985]"
          @click="batchContentQuery.refetch()"
        >
          <RefreshCw class="size-4" aria-hidden="true" />
          <span>Muat Ulang Materi</span>
        </button>
      </section>

      <!-- EMPTY STATE (NO PUBLISHED MATERIALS YET) -->
      <section
        v-else-if="materials.length === 0"
        data-testid="curriculum-empty-state"
        class="rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-950"
      >
        <div
          class="mx-auto grid size-14 place-items-center rounded-2xl bg-sky-50 text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-300"
        >
          <BookOpen class="size-6" aria-hidden="true" />
        </div>
        <h2 class="mt-4 text-lg font-extrabold text-gray-900 dark:text-white">
          Modul Belum Diterbitkan untuk Batch Ini
        </h2>
        <p class="mx-auto mt-1.5 max-w-lg text-sm text-gray-600 dark:text-gray-400">
          Mentor sedang menyiapkan file PDF dan tautan materi pembelajaran. Pantau pengumuman batch
          secara berkala untuk jadwal rilis modul pertama.
        </p>
        <div class="mt-5 flex flex-wrap justify-center gap-3">
          <RouterLink
            :to="{ name: 'talent-forum' }"
            class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-sm font-bold text-white hover:bg-[#075985]"
          >
            <Megaphone class="size-4" aria-hidden="true" />
            <span>Lihat Pengumuman</span>
          </RouterLink>
          <button
            type="button"
            class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 text-sm font-semibold text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
            @click="batchContentQuery.refetch()"
          >
            <RefreshCw class="size-4" aria-hidden="true" />
            <span>Cek Ulang</span>
          </button>
        </div>
      </section>

      <!-- CONTENT LOADED -->
      <template v-else>
        <!-- Filter & Search Control Bar -->
        <section
          aria-label="Filter dan pencarian materi"
          class="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-950"
        >
          <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
            <!-- Search -->
            <div class="relative min-w-0 flex-1">
              <Search
                class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gray-400"
                aria-hidden="true"
              />
              <input
                v-model="searchQuery"
                type="search"
                data-testid="curriculum-search-input"
                placeholder="Cari judul modul, topik, atau nama file PDF..."
                aria-label="Cari modul pembelajaran"
                class="min-h-11 w-full rounded-xl border border-gray-200 bg-gray-50 pr-4 pl-10 text-sm text-gray-900 placeholder:text-gray-500 focus:border-[#0369A1] focus:bg-white focus:outline-2 focus:outline-offset-0 focus:outline-[#0369A1]/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:placeholder:text-gray-400"
              />
            </div>

            <!-- Role Filter -->
            <div class="flex flex-wrap items-center gap-2">
              <label class="sr-only" for="curriculum-role-filter">Filter peran</label>
              <select
                id="curriculum-role-filter"
                v-model="selectedRole"
                data-testid="curriculum-role-filter"
                class="min-h-11 rounded-xl border border-gray-200 bg-white px-3.5 text-sm font-semibold text-gray-800 focus:border-[#0369A1] focus:outline-2 focus:outline-[#0369A1]/20 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              >
                <option value="all">Semua Peran</option>
                <option value="solution_engineer">Solution Engineer (SA &amp; Builder)</option>
                <option value="qa">QA (Quality Assurance)</option>
              </select>

              <!-- Completion Status Filter -->
              <div
                class="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1 dark:border-gray-700 dark:bg-gray-900"
                role="group"
                aria-label="Filter status belajar"
              >
                <button
                  type="button"
                  class="min-h-9 rounded-lg px-3 text-xs font-bold transition"
                  :class="
                    statusFilter === 'all'
                      ? 'bg-white text-[#0369A1] shadow-xs dark:bg-gray-800 dark:text-sky-300'
                      : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                  "
                  @click="statusFilter = 'all'"
                >
                  Semua
                </button>
                <button
                  type="button"
                  class="min-h-9 rounded-lg px-3 text-xs font-bold transition"
                  :class="
                    statusFilter === 'pending'
                      ? 'bg-white text-[#0369A1] shadow-xs dark:bg-gray-800 dark:text-sky-300'
                      : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                  "
                  @click="statusFilter = 'pending'"
                >
                  Belum Selesai
                </button>
                <button
                  type="button"
                  class="min-h-9 rounded-lg px-3 text-xs font-bold transition"
                  :class="
                    statusFilter === 'done'
                      ? 'bg-white text-[#0369A1] shadow-xs dark:bg-gray-800 dark:text-sky-300'
                      : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
                  "
                  @click="statusFilter = 'done'"
                >
                  Selesai
                </button>
              </div>

              <button
                type="button"
                aria-label="Muat ulang daftar materi"
                class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
                :disabled="batchContentQuery.isFetching.value"
                @click="batchContentQuery.refetch()"
              >
                <RefreshCw
                  class="size-4"
                  :class="{ 'animate-spin': batchContentQuery.isFetching.value }"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          <!-- Week Strip Filter Chips -->
          <div
            v-if="availableWeeks.length > 1"
            class="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3 dark:border-gray-800"
            role="tablist"
            aria-label="Filter berdasarkan minggu"
          >
            <button
              type="button"
              role="tab"
              :aria-selected="selectedWeek === 'all'"
              data-testid="week-chip-all"
              class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition"
              :class="
                selectedWeek === 'all'
                  ? 'border-[#0369A1] bg-[#0369A1] text-white'
                  : 'border-gray-200 bg-white text-gray-700 hover:border-sky-300 hover:text-[#0369A1] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200'
              "
              @click="selectedWeek = 'all'"
            >
              <span>Semua Minggu</span>
              <span
                class="rounded-full px-1.5 py-0.5 text-[11px] tabular-nums"
                :class="
                  selectedWeek === 'all'
                    ? 'bg-white/20 text-white'
                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                "
              >
                {{ materials.length }}
              </span>
            </button>

            <button
              v-for="wk in availableWeeks"
              :key="wk.label"
              type="button"
              role="tab"
              :aria-selected="selectedWeek === wk.label"
              :data-testid="`week-chip-${wk.label}`"
              class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition"
              :class="
                selectedWeek === wk.label
                  ? 'border-[#0369A1] bg-[#0369A1] text-white'
                  : 'border-gray-200 bg-white text-gray-700 hover:border-sky-300 hover:text-[#0369A1] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200'
              "
              @click="selectedWeek = wk.label"
            >
              <span>{{ wk.label }}</span>
              <span
                class="rounded-full px-1.5 py-0.5 text-[11px] tabular-nums"
                :class="
                  selectedWeek === wk.label
                    ? 'bg-white/20 text-white'
                    : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'
                "
              >
                {{ wk.count }}
              </span>
            </button>
          </div>
        </section>

        <!-- FILTERED EMPTY STATE -->
        <section
          v-if="groupedWeeks.length === 0"
          data-testid="curriculum-filter-empty"
          class="rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-950"
        >
          <p class="text-base font-extrabold text-gray-900 dark:text-white">
            Tidak ada modul yang sesuai dengan filter saat ini
          </p>
          <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Coba ubah kata kunci pencarian, pilihan minggu, atau status belajar.
          </p>
          <button
            v-if="hasActiveFilters"
            type="button"
            class="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 text-sm font-bold text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
            @click="resetFilters"
          >
            <RotateCcw class="size-4" aria-hidden="true" />
            <span>Reset Semua Filter</span>
          </button>
        </section>

        <!-- WEEK-BY-WEEK MODULE GROUPS -->
        <div v-else class="space-y-8">
          <section
            v-for="group in groupedWeeks"
            :key="group.key"
            :data-testid="`curriculum-week-group-${group.key}`"
            class="space-y-4"
          >
            <!-- Week Section Header -->
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-3">
                <span
                  class="grid size-9 shrink-0 place-items-center rounded-xl bg-[#0B2B6B] text-xs font-extrabold text-white tabular-nums dark:bg-sky-600"
                >
                  {{ group.indexNumber }}
                </span>
                <div>
                  <h2 class="text-lg font-extrabold tracking-tight text-gray-950 dark:text-white">
                    {{ group.label }}
                  </h2>
                  <p class="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                    {{ group.materials.length }} modul tersedia
                  </p>
                </div>
              </div>

              <span
                class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tabular-nums"
                :class="
                  group.completedCount === group.materials.length && group.materials.length > 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300'
                "
              >
                <CheckCircle2
                  v-if="
                    group.completedCount === group.materials.length && group.materials.length > 0
                  "
                  class="size-3.5 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>{{ group.completedCount }} / {{ group.materials.length }} selesai</span>
              </span>
            </div>

            <!-- Modules Grid inside Week (2-Column Wide Layout, Thumbnail-Free Architectural Header) -->
            <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
              <article
                v-for="mat in group.materials"
                :key="mat.id"
                :data-testid="`curriculum-card-${mat.id}`"
                class="group flex flex-col justify-between overflow-hidden rounded-2xl border bg-white transition duration-150 hover:border-sky-300 dark:bg-slate-950 dark:hover:border-sky-800"
                :class="
                  isCompleted(mat.id)
                    ? 'border-teal-200/90 dark:border-teal-900/60'
                    : 'border-slate-200/80 dark:border-slate-800'
                "
              >
                <div>
                  <!-- Architectural Top Header Strip (No Thumbnail) -->
                  <div
                    class="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5"
                    :class="
                      isCompleted(mat.id)
                        ? 'border-teal-100 bg-teal-50/45 dark:border-teal-900/50 dark:bg-teal-950/25'
                        : 'border-slate-100 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-900/60'
                    "
                  >
                    <div class="flex items-center gap-2.5">
                      <span
                        class="grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold tabular-nums"
                        :class="
                          isCompleted(mat.id)
                            ? 'bg-[#0D7A70] text-white'
                            : 'border border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                        "
                      >
                        <CheckCircle2
                          v-if="isCompleted(mat.id)"
                          class="size-3.5"
                          aria-hidden="true"
                        />
                        <span v-else>{{ getMaterialOrderNumber(mat.id) }}</span>
                      </span>
                      <span
                        class="font-mono text-xs font-bold tracking-wide text-[#0A5378] dark:text-sky-300"
                      >
                        MODUL {{ getMaterialOrderNumber(mat.id) }}
                      </span>
                      <span
                        v-if="mat.week_label"
                        class="text-slate-300 dark:text-slate-600"
                        aria-hidden="true"
                        >·</span
                      >
                      <span
                        v-if="mat.week_label"
                        class="text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        {{ mat.week_label }}
                      </span>
                    </div>

                    <div
                      class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400"
                    >
                      <span v-if="mat.duration_label">{{ mat.duration_label }}</span>
                      <template v-if="mat.has_pdf && mat.pdf_file_size > 0">
                        <span v-if="mat.duration_label" aria-hidden="true">·</span>
                        <span>PDF {{ formatFileSize(mat.pdf_file_size) }}</span>
                      </template>
                      <template v-if="mat.video_url">
                        <span
                          v-if="mat.duration_label || (mat.has_pdf && mat.pdf_file_size > 0)"
                          aria-hidden="true"
                          >·</span
                        >
                        <span class="font-semibold text-[#0284C7] dark:text-sky-300">Video</span>
                      </template>
                      <span aria-hidden="true">·</span>
                      <span class="font-medium text-slate-700 dark:text-slate-200">
                        {{ roleScopeMeta(mat.role_scope).label }}
                      </span>
                    </div>
                  </div>

                  <!-- Card Main Content -->
                  <div class="px-5 pt-4">
                    <h3 class="text-base font-bold leading-snug text-slate-950 dark:text-white">
                      {{ mat.title }}
                    </h3>

                    <p
                      v-if="mat.description"
                      class="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300"
                    >
                      {{ mat.description }}
                    </p>
                    <p
                      v-else-if="mat.pdf_file_name"
                      class="mt-2 truncate text-xs text-slate-500 dark:text-slate-400"
                    >
                      Lampiran: {{ mat.pdf_file_name }}
                    </p>
                  </div>
                </div>

                <!-- Aligned Bottom Action Footer -->
                <div
                  class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 pt-3.5 pb-4 dark:border-slate-800"
                >
                  <div class="flex flex-wrap items-center gap-2">
                    <button
                      v-if="mat.has_pdf || !mat.video_url"
                      type="button"
                      :data-testid="`read-material-btn-${mat.id}`"
                      class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#0A5378] px-4 text-xs font-semibold text-white transition hover:bg-[#084260] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0284C7]"
                      @click="openMaterialReader(mat, 'pdf')"
                    >
                      <Eye class="size-3.5 shrink-0" aria-hidden="true" />
                      <span>Buka PDF / Materi</span>
                    </button>

                    <button
                      v-if="mat.video_url"
                      type="button"
                      class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                      @click="openMaterialReader(mat, 'video')"
                    >
                      <PlayCircle class="size-3.5 shrink-0 text-[#0284C7]" aria-hidden="true" />
                      <span>Tonton Video</span>
                    </button>

                    <button
                      v-if="mat.has_pdf"
                      type="button"
                      :disabled="downloadingPdfId === mat.id"
                      :data-testid="`download-material-btn-${mat.id}`"
                      :aria-label="`Unduh PDF ${mat.title}`"
                      title="Unduh PDF"
                      class="inline-flex size-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-[#0A5378] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                      @click="handleDownloadPdf(mat)"
                    >
                      <Download class="size-4 shrink-0" aria-hidden="true" />
                    </button>
                  </div>

                  <!-- Progress Toggle (Ghost / Outline, Right Aligned) -->
                  <button
                    v-if="!isReadOnlyHistory"
                    type="button"
                    :data-testid="`toggle-done-btn-${mat.id}`"
                    :aria-pressed="isCompleted(mat.id)"
                    class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D7A70]"
                    :class="
                      isCompleted(mat.id)
                        ? 'border-teal-200 bg-teal-50 text-[#0D7A70] hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/70'
                        : 'border-slate-200 bg-transparent text-slate-600 hover:border-teal-300 hover:bg-teal-50/40 hover:text-[#0D7A70] dark:border-slate-700 dark:text-slate-300 dark:hover:border-teal-700 dark:hover:bg-teal-950/40 dark:hover:text-teal-300'
                    "
                    @click="toggleCompleted(mat.id)"
                  >
                    <CheckCircle2 v-if="isCompleted(mat.id)" class="size-3.5" aria-hidden="true" />
                    <Circle v-else class="size-3.5 text-slate-400" aria-hidden="true" />
                    <span>{{ isCompleted(mat.id) ? 'Selesai' : 'Tandai Selesai' }}</span>
                  </button>
                </div>
              </article>
            </div>
          </section>
        </div>

        <!-- =============================================================== -->
        <!-- NEXT STEP STRIP: CONNECTED TASKS & LATEST ANNOUNCEMENT          -->
        <!-- =============================================================== -->
        <section
          v-if="tasks.length > 0 || pinnedAnnouncement"
          aria-label="Langkah lanjutan bootcamp"
          class="grid gap-4 pt-2 lg:grid-cols-2"
        >
          <div
            v-if="tasks.length > 0"
            class="flex flex-col justify-between rounded-3xl border border-gray-200 bg-white p-5 shadow-xs dark:border-gray-800 dark:bg-gray-950"
          >
            <div>
              <div
                class="flex items-center gap-2 text-xs font-bold text-[#0F766E] dark:text-teal-300"
              >
                <ClipboardList class="size-4" aria-hidden="true" />
                <span>Lanjut ke Praktik &amp; Asesmen</span>
              </div>
              <h2 class="mt-2 text-base font-extrabold text-gray-950 dark:text-white">
                Uji Pemahaman Lewat Tugas &amp; Proyek Batch Ini
              </h2>
              <p class="mt-1 text-sm text-gray-600 dark:text-gray-300">
                Tersedia
                <strong class="text-gray-900 dark:text-white"
                  >{{ assignmentCount }} tugas praktik</strong
                >,
                <strong class="text-gray-900 dark:text-white"
                  >{{ questionnaireCount }} kuesioner</strong
                >, dan
                <strong class="text-gray-900 dark:text-white"
                  >{{ requirementCount }} requirement proyek</strong
                >
                yang terhubung dengan modul di atas.
              </p>
            </div>
            <div class="mt-4">
              <RouterLink
                :to="{ name: 'talent-tasks' }"
                class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0F766E] px-4 text-xs font-bold text-white hover:bg-teal-800"
              >
                <span>Buka Tugas &amp; Proyek</span>
                <ArrowRight class="size-4" aria-hidden="true" />
              </RouterLink>
            </div>
          </div>

          <div
            v-if="pinnedAnnouncement"
            class="flex flex-col justify-between rounded-3xl border border-amber-200 bg-amber-50/60 p-5 shadow-xs dark:border-amber-900/50 dark:bg-amber-950/20"
          >
            <div>
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  class="inline-flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200"
                >
                  <Megaphone class="size-4" aria-hidden="true" />
                  <span>Pengumuman Terbaru Batch</span>
                </span>
                <span class="text-gray-600 dark:text-gray-400">
                  {{ formatDateShort(pinnedAnnouncement.created_at) }}
                </span>
              </div>
              <h2 class="mt-2 text-base font-extrabold text-gray-950 dark:text-white">
                {{ pinnedAnnouncement.title }}
              </h2>
              <p class="mt-1 line-clamp-2 text-sm text-gray-700 dark:text-gray-300">
                {{ pinnedAnnouncement.body }}
              </p>
            </div>
            <div class="mt-4">
              <RouterLink
                :to="{ name: 'talent-forum' }"
                class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-300 bg-white px-4 text-xs font-bold text-amber-950 hover:bg-amber-100/70 dark:border-amber-800 dark:bg-gray-900 dark:text-amber-200"
              >
                <span>Lihat Semua Pengumuman ({{ announcements.length }})</span>
                <ArrowRight class="size-4" aria-hidden="true" />
              </RouterLink>
            </div>
          </div>
        </section>
      </template>
    </template>

    <!-- =============================================================== -->
    <!-- BUILT-IN PDF READER & MODULE DETAIL MODAL                       -->
    <!-- =============================================================== -->
    <Teleport to="body">
      <div
        v-if="activeMaterial"
        class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-2 sm:p-5"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="`reader-title-${activeMaterial.id}`"
        data-testid="material-reader-modal"
        @click.self="closeMaterialReader"
      >
        <div
          class="flex h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl sm:rounded-3xl dark:border-gray-800 dark:bg-gray-950"
        >
          <!-- Modal Header -->
          <div
            class="flex flex-wrap items-start justify-between gap-3 border-b border-gray-200 px-4 py-3.5 sm:px-6 dark:border-gray-800"
          >
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2 text-xs">
                <span class="rounded-md bg-[#0B2B6B] px-2 py-0.5 font-bold text-white tabular-nums">
                  Modul {{ getMaterialOrderNumber(activeMaterial.id) }}
                </span>
                <span
                  v-if="activeMaterial.week_label"
                  class="rounded-md bg-gray-100 px-2 py-0.5 font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-200"
                >
                  {{ activeMaterial.week_label }}
                </span>
                <span v-if="activeMaterial.duration_label" class="text-gray-500 dark:text-gray-400">
                  {{ activeMaterial.duration_label }}
                </span>
              </div>
              <h2
                :id="`reader-title-${activeMaterial.id}`"
                class="mt-1 truncate text-base font-extrabold text-gray-950 sm:text-lg dark:text-white"
              >
                {{ activeMaterial.title }}
              </h2>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                v-if="!isReadOnlyHistory"
                type="button"
                class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition"
                :class="
                  isCompleted(activeMaterial.id)
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                    : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100'
                "
                @click="toggleCompleted(activeMaterial.id)"
              >
                <CheckCircle2
                  v-if="isCompleted(activeMaterial.id)"
                  class="size-4"
                  aria-hidden="true"
                />
                <Circle v-else class="size-4 text-gray-400" aria-hidden="true" />
                <span>{{
                  isCompleted(activeMaterial.id) ? 'Sudah Selesai' : 'Tandai Selesai'
                }}</span>
              </button>

              <button
                v-if="activeMaterial.has_pdf"
                type="button"
                :disabled="downloadingPdfId === activeMaterial.id"
                class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#0369A1] px-3.5 text-xs font-bold text-white hover:bg-[#075985] disabled:opacity-60"
                @click="handleDownloadPdf(activeMaterial)"
              >
                <Download class="size-4" aria-hidden="true" />
                <span>Unduh PDF</span>
              </button>

              <button
                v-if="readerPdfUrl && readerTab === 'pdf'"
                type="button"
                class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 text-xs font-bold text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                @click="openPdfInNewTab"
              >
                <ExternalLink class="size-3.5" aria-hidden="true" />
                <span>Tab Baru</span>
              </button>

              <button
                type="button"
                data-testid="close-reader-modal-btn"
                aria-label="Tutup pratinjau modul"
                class="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
                @click="closeMaterialReader"
              >
                <X class="size-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <!-- PDF / Video Mode Switcher (if both exist) -->
          <div
            v-if="activeMaterial.has_pdf && activeMaterial.video_url"
            class="flex items-center gap-2 border-b border-gray-200 bg-gray-50 px-4 py-2 sm:px-6 dark:border-gray-800 dark:bg-gray-900"
          >
            <button
              type="button"
              class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition"
              :class="
                readerTab === 'pdf'
                  ? 'bg-white text-[#0369A1] shadow-xs dark:bg-gray-800 dark:text-sky-300'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-400'
              "
              @click="readerTab = 'pdf'"
            >
              <FileText class="size-3.5" aria-hidden="true" />
              <span>Dokumen PDF</span>
            </button>
            <button
              type="button"
              class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition"
              :class="
                readerTab === 'video'
                  ? 'bg-white text-indigo-700 shadow-xs dark:bg-gray-800 dark:text-indigo-300'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-400'
              "
              @click="readerTab = 'video'"
            >
              <Video class="size-3.5" aria-hidden="true" />
              <span>Video Materi</span>
            </button>
          </div>

          <!-- Modal Content Area -->
          <div class="relative flex-1 overflow-auto bg-gray-100 dark:bg-gray-900">
            <!-- PDF VIEW -->
            <template v-if="readerTab === 'pdf'">
              <div
                v-if="readerLoading"
                class="flex h-full flex-col items-center justify-center gap-3 p-8 text-center"
              >
                <RefreshCw class="size-7 animate-spin text-[#0369A1]" aria-hidden="true" />
                <p class="text-sm font-semibold text-gray-700 dark:text-gray-200">
                  Menyiapkan dokumen PDF "{{ activeMaterial.title }}"...
                </p>
              </div>

              <div
                v-else-if="readerError"
                class="flex h-full flex-col items-center justify-center gap-3 p-8 text-center"
              >
                <AlertCircle class="size-8 text-red-600" aria-hidden="true" />
                <p class="max-w-md text-sm font-semibold text-gray-800 dark:text-gray-200">
                  {{ readerError }}
                </p>
                <button
                  type="button"
                  class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-sm font-bold text-white hover:bg-[#075985]"
                  @click="handleDownloadPdf(activeMaterial)"
                >
                  <Download class="size-4" aria-hidden="true" />
                  <span>Unduh PDF Langsung</span>
                </button>
              </div>

              <object
                v-else-if="readerPdfUrl"
                :data="readerPdfUrl"
                type="application/pdf"
                :aria-label="`Pratinjau PDF ${activeMaterial.title}`"
                class="h-full w-full bg-white"
              >
                <div class="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
                  <FileText class="size-10 text-[#0369A1]" aria-hidden="true" />
                  <p class="max-w-md text-sm font-semibold text-gray-800 dark:text-gray-200">
                    Pratinjau PDF langsung tidak didukung browser perangkat ini. Anda tetap dapat
                    membukanya di tab baru atau mengunduh filenya.
                  </p>
                  <div class="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0369A1] px-5 text-sm font-bold text-white hover:bg-[#075985]"
                      @click="handleDownloadPdf(activeMaterial)"
                    >
                      <Download class="size-4" aria-hidden="true" />
                      <span>Unduh PDF</span>
                    </button>
                    <button
                      type="button"
                      class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 text-sm font-bold text-gray-800 hover:bg-gray-50"
                      @click="openPdfInNewTab"
                    >
                      <ExternalLink class="size-4" aria-hidden="true" />
                      <span>Buka di Tab Baru</span>
                    </button>
                  </div>
                </div>
              </object>

              <div
                v-else
                class="flex h-full flex-col items-center justify-center gap-2 p-8 text-center"
              >
                <FileText class="size-8 text-gray-400" aria-hidden="true" />
                <p class="text-sm font-semibold text-gray-700 dark:text-gray-300">
                  Modul ini belum melampirkan file PDF.
                </p>
              </div>
            </template>

            <!-- VIDEO VIEW -->
            <template v-else-if="readerTab === 'video'">
              <div
                v-if="activeEmbedVideoUrl"
                class="flex h-full items-center justify-center bg-slate-950 p-4"
              >
                <iframe
                  :src="activeEmbedVideoUrl"
                  :title="`Video ${activeMaterial.title}`"
                  class="aspect-video w-full max-w-4xl rounded-xl border-0"
                  allow="
                    accelerometer;
                    autoplay;
                    clipboard-write;
                    encrypted-media;
                    gyroscope;
                    picture-in-picture;
                  "
                  allowfullscreen
                />
              </div>
              <div
                v-else
                class="flex h-full flex-col items-center justify-center gap-3 p-8 text-center"
              >
                <PlayCircle
                  class="size-10 text-indigo-600 dark:text-indigo-400"
                  aria-hidden="true"
                />
                <h3 class="text-base font-extrabold text-gray-900 dark:text-white">
                  Buka Video di Platform Asli
                </h3>
                <p class="max-w-md text-sm text-gray-600 dark:text-gray-300">
                  Tautan video ini dibuka langsung di tab baru agar kualitas pemutaran tetap
                  optimal.
                </p>
                <a
                  :href="activeMaterial.video_url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-700 px-5 text-sm font-bold text-white hover:bg-indigo-800"
                >
                  <ExternalLink class="size-4" aria-hidden="true" />
                  <span>Tonton Video Sekarang</span>
                </a>
              </div>
            </template>
          </div>

          <!-- Modal Footer: Description & Prev/Next Module Navigation -->
          <div
            class="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-white px-4 py-3 sm:px-6 dark:border-gray-800 dark:bg-gray-950"
          >
            <button
              type="button"
              :disabled="!prevMaterial"
              class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 text-xs font-bold text-gray-800 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              @click="prevMaterial && openMaterialReader(prevMaterial)"
            >
              <ArrowLeft class="size-4" aria-hidden="true" />
              <span class="hidden sm:inline">{{ prevMaterial?.title || 'Modul Sebelumnya' }}</span>
              <span class="sm:hidden">Sebelumnya</span>
            </button>

            <span class="text-xs font-semibold text-gray-500 tabular-nums dark:text-gray-400">
              {{ activeMaterialIndex + 1 }} / {{ materials.length }}
            </span>

            <button
              type="button"
              :disabled="!nextMaterial"
              class="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3.5 text-xs font-bold text-gray-800 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
              @click="nextMaterial && openMaterialReader(nextMaterial)"
            >
              <span class="hidden sm:inline">{{ nextMaterial?.title || 'Modul Berikutnya' }}</span>
              <span class="sm:hidden">Berikutnya</span>
              <ArrowRight class="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
