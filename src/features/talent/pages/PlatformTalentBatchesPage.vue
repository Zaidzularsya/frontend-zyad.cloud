<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowRight,
  BookOpen,
  CalendarRange,
  ClipboardList,
  GraduationCap,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useAuthStore } from '@/stores/auth.store'

import {
  useAdminTalentBatchesQuery,
  useCreateAdminTalentBatchMutation,
} from '../api/talent.queries'
import BatchControlCenter from '../components/BatchControlCenter.vue'
import { BATCH_STATUS_META } from '../constants'
import type { TalentBatchStatus } from '../types'
import { formatDateShort } from '../utils/format'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const canManage = computed(() => auth.can('platform.talent.manage'))

const batchesQuery = useAdminTalentBatchesQuery()
const createMutation = useCreateAdminTalentBatchMutation()

const selectedBatchId = ref(typeof route.query.batch === 'string' ? route.query.batch : '')
const searchInput = ref('')
const statusFilter = ref<'' | TalentBatchStatus>('')

watch(
  () => route.query.batch,
  (val) => {
    selectedBatchId.value = typeof val === 'string' ? val : ''
  },
)

const STATUS_OPTIONS: Array<{ value: '' | TalentBatchStatus; label: string }> = [
  { value: '', label: 'Semua' },
  { value: 'open', label: 'Dibuka' },
  { value: 'draft', label: 'Draf' },
  { value: 'closed', label: 'Ditutup' },
  { value: 'archived', label: 'Arsip' },
]

const batches = computed(() => batchesQuery.data.value ?? [])

const filteredBatches = computed(() => {
  const q = searchInput.value.trim().toLowerCase()
  return batches.value.filter((b) => {
    if (statusFilter.value && b.status !== statusFilter.value) return false
    if (q && !b.title.toLowerCase().includes(q) && !b.slug.toLowerCase().includes(q)) return false
    return true
  })
})

const summary = computed(() => ({
  total: batches.value.length,
  open: batches.value.filter((b) => b.status === 'open').length,
  applicants: batches.value.reduce((acc, b) => acc + (b.application_count ?? 0), 0),
  seats: batches.value.reduce((acc, b) => acc + b.seats_taken, 0),
}))

const hasActiveFilter = computed(() => Boolean(searchInput.value.trim() || statusFilter.value))

function resetFilters() {
  searchInput.value = ''
  statusFilter.value = ''
}

function openBatchControl(batchId: string) {
  selectedBatchId.value = batchId
  void router.replace({ query: { ...route.query, batch: batchId } })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function backToBatches() {
  selectedBatchId.value = ''
  const nextQuery = { ...route.query }
  delete nextQuery.batch
  void router.replace({ query: nextQuery })
}

// Create Batch Modal
const createModalOpen = ref(false)
const formError = ref('')
const form = reactive({
  slug: '',
  title: '',
  description: '',
  status: 'open' as TalentBatchStatus,
  capacity: 20,
})

function openCreate() {
  form.slug = ''
  form.title = ''
  form.description = ''
  form.status = 'open'
  form.capacity = 20
  formError.value = ''
  createModalOpen.value = true
}

function closeCreate() {
  createModalOpen.value = false
}

async function saveNewBatch() {
  formError.value = ''
  if (!form.slug.trim()) {
    formError.value = 'Slug batch wajib diisi (mis. batch-2-zero-to-project).'
    return
  }
  if (!form.title.trim()) {
    formError.value = 'Judul batch wajib diisi.'
    return
  }
  try {
    const created = await createMutation.mutateAsync({
      slug: form.slug.trim().toLowerCase(),
      title: form.title.trim(),
      description: form.description.trim(),
      status: form.status,
      capacity: Number(form.capacity),
    })
    closeCreate()
    openBatchControl(created.id)
  } catch (err) {
    const maybe = err as { response?: { data?: { message?: string } } }
    formError.value = maybe?.response?.data?.message || 'Gagal membuat batch baru.'
  }
}

function handleEscape(event: KeyboardEvent) {
  if (event.key === 'Escape' && createModalOpen.value) closeCreate()
}

onMounted(() => document.addEventListener('keydown', handleEscape))
onBeforeUnmount(() => document.removeEventListener('keydown', handleEscape))
</script>

<template>
  <div class="w-full space-y-6">
    <!-- DRILL-DOWN VIEW: BATCH CONTROL CENTER -->
    <BatchControlCenter v-if="selectedBatchId" :batch-id="selectedBatchId" @back="backToBatches" />

    <!-- GRID VIEW: DAFTAR BATCH (MATCHING /platform/features STYLE) -->
    <template v-else>
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-gray-950 dark:text-gray-50">
            Batch Bootcamp
          </h1>
          <p class="mt-1 text-gray-600 dark:text-gray-400">
            Pilih periode batch untuk mengelola detail periode, kurikulum PDF/video, tugas &amp;
            proyek, serta pengumuman peserta.
          </p>
          <div
            v-if="!batchesQuery.isPending.value && !batchesQuery.isError.value && batches.length"
            class="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium"
          >
            <span
              class="inline-flex items-center rounded-full bg-gray-200/80 px-2.5 py-1 text-gray-800 dark:bg-gray-800 dark:text-gray-200"
            >
              {{ summary.total }} batch
            </span>
            <span
              class="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
            >
              <span class="size-1.5 rounded-full bg-teal-500" aria-hidden="true" />
              {{ summary.open }} dibuka
            </span>
            <span
              class="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-1 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
            >
              {{ summary.applicants }} total pendaftar
            </span>
            <span
              v-if="summary.seats"
              class="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-1 text-[#0369A1] dark:bg-sky-950/70 dark:text-sky-300"
            >
              {{ summary.seats }} kursi terisi
            </span>
          </div>
        </div>

        <div class="flex flex-wrap gap-2.5">
          <BaseButton
            variant="outline"
            class="min-h-11"
            :disabled="batchesQuery.isFetching.value"
            @click="batchesQuery.refetch()"
          >
            <RefreshCw
              class="size-4"
              :class="{ 'animate-spin': batchesQuery.isFetching.value }"
              aria-hidden="true"
            />
            Muat ulang
          </BaseButton>
          <BaseButton
            v-if="canManage"
            data-testid="create-batch-btn"
            class="min-h-11"
            @click="openCreate"
          >
            <Plus class="size-4" aria-hidden="true" />
            Buat Batch Baru
          </BaseButton>
        </div>
      </header>

      <!-- Filter Bar (matching /platform/features) -->
      <section
        aria-label="Filter batch bootcamp"
        class="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200/90 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900"
      >
        <label class="relative min-w-56 flex-1">
          <span class="sr-only">Cari batch</span>
          <Search
            class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gray-500 dark:text-gray-400"
            aria-hidden="true"
          />
          <input
            v-model="searchInput"
            type="search"
            placeholder="Cari judul atau slug batch..."
            class="min-h-11 w-full rounded-xl border border-gray-300 bg-white py-2 pr-3 pl-10 text-sm outline-none transition-colors placeholder:text-gray-500 focus:border-brand-500 focus-visible:ring-3 focus-visible:ring-brand-500/40 dark:border-gray-700 dark:bg-gray-950"
          />
        </label>

        <div
          class="inline-flex flex-wrap rounded-xl border border-gray-300 bg-gray-50 p-1 dark:border-gray-700 dark:bg-gray-950"
          role="group"
          aria-label="Filter status batch"
        >
          <button
            v-for="option in STATUS_OPTIONS"
            :key="option.label"
            type="button"
            :aria-pressed="statusFilter === option.value"
            class="min-h-9 rounded-lg px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-brand-500"
            :class="
              statusFilter === option.value
                ? 'bg-white font-semibold text-brand-600 shadow-xs dark:bg-gray-800 dark:text-brand-300'
                : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
            "
            @click="statusFilter = option.value"
          >
            {{ option.label }}
          </button>
        </div>

        <button
          v-if="hasActiveFilter"
          type="button"
          class="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-brand-500 underline underline-offset-4 hover:bg-brand-50"
          @click="resetFilters"
        >
          <X class="size-4" aria-hidden="true" />
          Reset
        </button>
      </section>

      <!-- Loading -->
      <div
        v-if="batchesQuery.isPending.value"
        class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
        role="status"
      >
        <div
          v-for="n in 3"
          :key="n"
          class="h-56 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
        />
      </div>

      <!-- Error -->
      <div
        v-else-if="batchesQuery.isError.value"
        role="alert"
        class="rounded-2xl border border-red-200 bg-white p-8 dark:border-red-900/60 dark:bg-gray-900"
      >
        <h2 class="text-lg font-semibold text-red-800 dark:text-red-300">
          Daftar batch gagal dimuat
        </h2>
        <BaseButton class="mt-4" variant="outline" @click="batchesQuery.refetch()">
          Muat ulang
        </BaseButton>
      </div>

      <!-- Empty -->
      <div
        v-else-if="filteredBatches.length === 0"
        class="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-400"
      >
        Tidak ada batch yang cocok dengan filter saat ini.
      </div>

      <!-- Clickable Batch Cards Grid (matching /platform/features module cards) -->
      <div
        v-else
        data-testid="batch-cards-grid"
        class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
      >
        <button
          v-for="batch in filteredBatches"
          :key="batch.id"
          type="button"
          :data-testid="`batch-card-${batch.slug}`"
          class="group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          :class="
            batch.status === 'open'
              ? 'border-gray-200/90 bg-white shadow-xs hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-brand-700'
              : 'border-dashed border-gray-300 bg-white/80 hover:border-gray-400 dark:border-gray-700 dark:bg-gray-900/70'
          "
          @click="openBatchControl(batch.id)"
        >
          <div
            class="absolute inset-x-0 top-0 h-1 opacity-0 transition-opacity group-hover:opacity-100"
            style="background: linear-gradient(100deg, #0ea5e9 0%, #2dd4bf 100%)"
            aria-hidden="true"
          />

          <div>
            <div class="flex items-start justify-between gap-3">
              <span
                class="grid size-12 shrink-0 place-items-center rounded-2xl text-white shadow-2xs"
                :class="
                  batch.status === 'open'
                    ? 'bg-gradient-to-br from-[#0B2B6B] via-[#0369A1] to-[#0F766E]'
                    : 'bg-gray-500'
                "
              >
                <GraduationCap class="size-6" aria-hidden="true" />
              </span>
              <span
                class="shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                :class="BATCH_STATUS_META[batch.status].badgeClass"
              >
                {{ BATCH_STATUS_META[batch.status].label }}
              </span>
            </div>

            <div class="mt-4">
              <code
                class="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] text-gray-600 dark:bg-gray-800 dark:text-gray-400"
              >
                {{ batch.slug }}
              </code>
              <h2
                class="mt-1.5 text-base font-bold leading-snug tracking-tight text-gray-950 transition-colors group-hover:text-brand-600 dark:text-gray-50 dark:group-hover:text-brand-300"
              >
                {{ batch.title }}
              </h2>
              <p
                v-if="batch.description"
                class="mt-1.5 line-clamp-2 text-xs leading-relaxed text-gray-600 dark:text-gray-400"
              >
                {{ batch.description }}
              </p>
            </div>

            <!-- Live Content & Capacity Counters -->
            <div class="mt-4 flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <span
                class="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-gray-700 tabular-nums dark:bg-gray-800 dark:text-gray-200"
              >
                <Users class="size-3" aria-hidden="true" />
                Kursi {{ batch.seats_taken }}/{{ batch.capacity }}
              </span>
              <span
                class="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-gray-700 tabular-nums dark:bg-gray-800 dark:text-gray-200"
              >
                {{ batch.application_count }} pendaftar
              </span>
              <span
                v-if="batch.status_counts.graduated"
                class="inline-flex items-center rounded-full bg-teal-50 px-2.5 py-1 text-teal-800 tabular-nums dark:bg-teal-950/60 dark:text-teal-200"
              >
                {{ batch.status_counts.graduated }} lulus
              </span>
              <span
                class="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[#0369A1] tabular-nums dark:bg-sky-950/60 dark:text-sky-200"
              >
                <BookOpen class="size-3" aria-hidden="true" />
                {{ batch.material_count ?? 0 }} materi
              </span>
              <span
                class="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-teal-800 tabular-nums dark:bg-teal-950/60 dark:text-teal-200"
              >
                <ClipboardList class="size-3" aria-hidden="true" />
                {{ batch.task_count ?? 0 }} tugas
              </span>
              <span
                class="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-900 tabular-nums dark:bg-amber-950/60 dark:text-amber-200"
              >
                <Megaphone class="size-3" aria-hidden="true" />
                {{ batch.announcement_count ?? 0 }} info
              </span>
              <span
                class="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-800 tabular-nums dark:bg-indigo-950/60 dark:text-indigo-200"
              >
                <CalendarRange class="size-3" aria-hidden="true" />
                {{ batch.schedule_count ?? 0 }} jadwal
              </span>
              <span
                v-if="batch.status === 'open' && batch.is_registration_open === false"
                class="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-1 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200"
              >
                Pendaftaran Tutup
              </span>
            </div>
          </div>

          <div
            class="mt-5 flex items-center justify-between border-t border-gray-100 pt-3.5 text-xs dark:border-gray-800"
          >
            <span class="text-gray-500">Dibuat {{ formatDateShort(batch.created_at) }}</span>
            <span
              class="inline-flex items-center gap-1 font-bold text-[#0369A1] group-hover:translate-x-0.5 transition-transform dark:text-sky-300"
            >
              Kelola Batch
              <ArrowRight class="size-3.5" aria-hidden="true" />
            </span>
          </div>
        </button>
      </div>
    </template>

    <!-- Create Batch Modal -->
    <div
      v-if="createModalOpen"
      class="fixed inset-0 z-50 grid place-items-center bg-gray-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Buat Batch Bootcamp Baru"
      @click.self="closeCreate"
    >
      <div
        class="w-full max-w-lg rounded-2xl border bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-950"
      >
        <div class="flex items-center justify-between border-b pb-3 dark:border-gray-800">
          <h2 class="text-base font-bold text-gray-900 dark:text-white">
            Buat Batch Bootcamp Baru
          </h2>
          <button
            type="button"
            aria-label="Tutup modal"
            class="grid size-9 place-items-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-900"
            @click="closeCreate"
          >
            <X class="size-4" aria-hidden="true" />
          </button>
        </div>

        <form class="mt-4 space-y-4" @submit.prevent="saveNewBatch">
          <div>
            <label for="new-batch-slug" class="block text-xs font-semibold">Slug Batch *</label>
            <input
              id="new-batch-slug"
              v-model="form.slug"
              type="text"
              required
              placeholder="batch-2-zero-to-project"
              class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>
          <div>
            <label for="new-batch-title" class="block text-xs font-semibold">Judul Batch *</label>
            <input
              id="new-batch-title"
              v-model="form.title"
              type="text"
              required
              placeholder="Bootcamp Zero to Project: Freelance Solution Engineering - Batch 2"
              class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>
          <div>
            <label for="new-batch-desc" class="block text-xs font-semibold">Deskripsi</label>
            <textarea
              id="new-batch-desc"
              v-model="form.description"
              rows="3"
              class="mt-1 w-full rounded-xl border border-gray-300 bg-white p-3 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </div>
          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label for="new-batch-status" class="block text-xs font-semibold">Status</label>
              <select
                id="new-batch-status"
                v-model="form.status"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900"
              >
                <option value="draft">Draf</option>
                <option value="open">Dibuka</option>
                <option value="closed">Ditutup</option>
                <option value="archived">Diarsipkan</option>
              </select>
            </div>
            <div>
              <label for="new-batch-cap" class="block text-xs font-semibold">Kapasitas</label>
              <input
                id="new-batch-cap"
                v-model.number="form.capacity"
                type="number"
                min="1"
                max="1000"
                class="mt-1 min-h-10 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm tabular-nums dark:border-gray-700 dark:bg-gray-900"
              />
            </div>
          </div>

          <p v-if="formError" role="alert" class="text-xs font-semibold text-red-600">
            {{ formError }}
          </p>

          <div class="flex justify-end gap-2 border-t pt-4 dark:border-gray-800">
            <BaseButton type="button" variant="outline" @click="closeCreate">Batal</BaseButton>
            <BaseButton type="submit" :disabled="createMutation.isPending.value">
              {{ createMutation.isPending.value ? 'Menyimpan...' : 'Buat & Kelola Batch' }}
            </BaseButton>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
