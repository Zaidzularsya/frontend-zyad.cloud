<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Download, ExternalLink, Search, X } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { talentHost } from '@/config/env'
import { useAuthStore } from '@/stores/auth.store'

import { talentApi } from '../api/talent.api'
import {
  useAdminBatchControlQuery,
  useAdminTalentApplicationsQuery,
  useAdminTalentBatchesQuery,
  useBulkTalentStatusMutation,
  useUpdateTalentStatusMutation,
} from '../api/talent.queries'
import BatchPhaseLine from '../components/BatchPhaseLine.vue'
import StatusChangeDialog, { type StatusChange } from '../components/StatusChangeDialog.vue'
import {
  APPLICATION_STATUS_GROUPS,
  APPLICATION_STATUS_META,
  BACKGROUND_OPTIONS,
  RATE_UNIT_OPTIONS,
} from '../constants'
import type {
  AdminTalentApplication,
  BulkTalentStatusResult,
  StatusOption,
  TalentApplicationStatus,
} from '../types'
import { apiErrorMessage } from '../utils/api-error'
import {
  backgroundLabel,
  formatDateShort,
  formatDateTime,
  formatExpectedRate,
  roleInterestLabel,
  whatsappUrl,
} from '../utils/format'
import { commonNextOptions, optionKey } from '../utils/status-options'

const auth = useAuthStore()
const canManage = computed(() => auth.can('platform.talent.manage'))
const canExport = computed(() => auth.can('platform.talent.export'))

const route = useRoute()
const filters = reactive({
  batch_id: typeof route.query.batch === 'string' ? route.query.batch : '',
  status: '',
  background: '',
  rate_unit: '',
  search: '',
  page: 1,
  per_page: 20,
})

const batchesQuery = useAdminTalentBatchesQuery()
const appsQuery = useAdminTalentApplicationsQuery(() => ({
  batch_id: filters.batch_id || undefined,
  status: filters.status || undefined,
  background: filters.background || undefined,
  rate_unit: filters.rate_unit || undefined,
  search: filters.search.trim() || undefined,
  page: filters.page,
  per_page: filters.per_page,
}))
const statusMutation = useUpdateTalentStatusMutation()

const bulkMutation = useBulkTalentStatusMutation()

const batches = computed(() => batchesQuery.data.value ?? [])
// Fase hanya bermakna untuk satu batch: yang dipilih di filter, atau satu-satunya batch yang ada.
const phaseBatch = computed(() =>
  batches.value.length === 1
    ? batches.value[0]
    : batches.value.find((b) => b.id === filters.batch_id),
)
const phaseQuery = useAdminBatchControlQuery(() => phaseBatch.value?.id ?? '')

const summary = computed(() => appsQuery.data.value?.summary)
const items = computed(() => appsQuery.data.value?.items ?? [])
const total = computed(() => appsQuery.data.value?.total ?? 0)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / filters.per_page)))

// Alur status terbuka sejak awal; bila admin menutupnya, browser ini mengingatnya.
const GUIDE_KEY = 'zyad_talent_status_guide_closed'
const guideOpen = ref(localStorage.getItem(GUIDE_KEY) !== '1')
function rememberGuide(event: Event) {
  guideOpen.value = (event.target as HTMLDetailsElement).open
  localStorage.setItem(GUIDE_KEY, guideOpen.value ? '0' : '1')
}

// --- Tab per tahap program ---
const activeGroup = computed(() =>
  APPLICATION_STATUS_GROUPS.find((g) =>
    g.statuses.includes(filters.status.split(',')[0] as TalentApplicationStatus),
  ),
)
const countOf = (statuses: readonly TalentApplicationStatus[]) =>
  statuses.reduce((sum, s) => sum + (summary.value?.[s] ?? 0), 0)

function setStatus(status: string) {
  filters.status = status
  filters.page = 1
}

// --- Tinjau satu pendaftar ---
const selectedApp = ref<AdminTalentApplication | null>(null)
const reviewNotes = ref('')
const reviewMessage = ref('')
const reviewError = ref('')
const isExporting = ref(false)
const exportError = ref('')

function openReview(app: AdminTalentApplication) {
  selectedApp.value = app
  reviewNotes.value = app.admin_notes
  reviewMessage.value = ''
  reviewError.value = ''
}

function closeReview() {
  selectedApp.value = null
}

async function saveNotes() {
  if (!selectedApp.value) return
  reviewMessage.value = ''
  reviewError.value = ''
  try {
    const res = await statusMutation.mutateAsync({
      id: selectedApp.value.id,
      payload: { admin_notes: reviewNotes.value },
    })
    selectedApp.value = res.application
    reviewMessage.value = 'Catatan tersimpan.'
  } catch (err) {
    reviewError.value = apiErrorMessage(err, 'Catatan gagal disimpan. Coba lagi.')
  }
}

// --- Pilih beberapa pendaftar ---
const selectedIds = ref<string[]>([])
const selectedApps = computed(() => items.value.filter((a) => selectedIds.value.includes(a.id)))
const allSelected = computed(
  () => items.value.length > 0 && selectedApps.value.length === items.value.length,
)
const bulkOptions = computed(() => commonNextOptions(selectedApps.value))
const bulkResult = ref<BulkTalentStatusResult | null>(null)
const bulkError = ref('')
const bulkIssues = computed(() =>
  (bulkResult.value?.results ?? []).filter((r) => !r.updated || r.email_error),
)

function toggleAll() {
  selectedIds.value = allSelected.value ? [] : items.value.map((a) => a.id)
}

watch(filters, () => (selectedIds.value = []))

// --- Ubah status: pilihannya selalu dari backend, layar hanya menampilkan ---
const change = ref<StatusChange | null>(null)
const isSaving = computed(() => statusMutation.isPending.value || bulkMutation.isPending.value)

function askChange(apps: AdminTalentApplication[], option: StatusOption, correction = false) {
  reviewMessage.value = ''
  reviewError.value = ''
  bulkResult.value = null
  bulkError.value = ''
  change.value = { apps, option, correction }
}

function cancelChange() {
  if (!isSaving.value) change.value = null
}

type ChangeInput = { notifyEmail: boolean; overCapacity: boolean; reason: string }

async function confirmChange(input: ChangeInput) {
  if (!change.value) return
  if (selectedApp.value) await saveOne(change.value, input)
  else await saveMany(change.value, input)
  change.value = null
}

async function saveOne({ apps, option, correction }: StatusChange, input: ChangeInput) {
  const app = apps[0]
  if (!app) return
  try {
    const res = await statusMutation.mutateAsync({
      id: app.id,
      payload: {
        status: option.status,
        level_result: option.level_result,
        expected_status: app.status,
        correction,
        reason: input.reason || undefined,
        over_capacity: input.overCapacity,
        notify_email: input.notifyEmail,
      },
    })
    selectedApp.value = res.application
    reviewMessage.value = res.email_error
      ? `Status tersimpan, tetapi email belum terkirim: ${res.email_error}`
      : res.email_notified
        ? `Status diubah ke ${option.label}. Email pemberitahuan sudah dikirim.`
        : `Status diubah ke ${option.label}. Tidak ada email yang dikirim.`
  } catch (err) {
    reviewError.value = apiErrorMessage(err, 'Status gagal diubah. Coba lagi.')
    // Pilihan di layar bisa sudah basi (diubah admin lain, kursi baru saja penuh): ambil ulang.
    void appsQuery.refetch()
    const fresh = await talentApi.getAdminApplication(app.id).catch(() => null)
    if (fresh && selectedApp.value?.id === app.id) selectedApp.value = fresh
  }
}

async function saveMany({ apps, option }: StatusChange, input: ChangeInput) {
  try {
    bulkResult.value = await bulkMutation.mutateAsync({
      items: apps.map((a) => ({ id: a.id, expected_status: a.status })),
      status: option.status,
      level_result: option.level_result,
      over_capacity: input.overCapacity,
      notify_email: input.notifyEmail,
    })
    selectedIds.value = []
  } catch (err) {
    bulkError.value = apiErrorMessage(err, 'Status gagal diubah. Coba lagi.')
    void appsQuery.refetch()
  }
}

async function handleExportCsv() {
  exportError.value = ''
  isExporting.value = true
  try {
    const blob = await talentApi.exportApplicationsCsv({
      batch_id: filters.batch_id || undefined,
      status: filters.status || undefined,
      background: filters.background || undefined,
      rate_unit: filters.rate_unit || undefined,
      search: filters.search.trim() || undefined,
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `talent-applications-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  } catch {
    exportError.value = 'Gagal mengekspor CSV pendaftar talent.'
  } finally {
    isExporting.value = false
  }
}

function handleEscape(event: KeyboardEvent) {
  if (event.key === 'Escape' && selectedApp.value && !change.value) {
    closeReview()
  }
}

onMounted(() => document.addEventListener('keydown', handleEscape))
onBeforeUnmount(() => document.removeEventListener('keydown', handleEscape))
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p
          class="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400"
        >
          Talent &amp; Bootcamp
        </p>
        <h1 class="mt-1 text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
          Pendaftar Talent
        </h1>
        <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Tinjau pendaftar dan putuskan langkah berikutnya untuk setiap orang.
        </p>
      </div>

      <BaseButton
        v-if="canExport"
        variant="secondary"
        :disabled="isExporting"
        class="inline-flex min-h-11 items-center gap-2"
        @click="handleExportCsv"
      >
        <Download class="size-4" aria-hidden="true" />
        {{ isExporting ? 'Mengekspor...' : 'Ekspor CSV' }}
      </BaseButton>
    </div>

    <p
      v-if="exportError"
      role="alert"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
    >
      {{ exportError }}
    </p>

    <!-- Fase batch dan arti status -->
    <section class="space-y-3 rounded-2xl border bg-white p-4 dark:bg-gray-950">
      <template v-if="phaseBatch">
        <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 class="text-sm font-bold text-gray-900 dark:text-white">{{ phaseBatch.title }}</h2>
          <p class="text-sm tabular-nums text-gray-700 dark:text-gray-300">
            Kursi terisi {{ phaseBatch.seats_taken }} dari {{ phaseBatch.capacity }}
          </p>
        </div>
        <BatchPhaseLine v-if="phaseQuery.data.value" :schedules="phaseQuery.data.value.schedules" />
      </template>
      <p v-else class="text-sm text-gray-700 dark:text-gray-300">
        Pilih satu batch di filter untuk melihat fase dan sisa kursinya.
      </p>

      <details :open="guideOpen" data-testid="status-guide" @toggle="rememberGuide">
        <summary
          class="min-h-8 cursor-pointer text-sm font-semibold text-[#0369A1] dark:text-sky-300"
        >
          Alur dan arti status
        </summary>
        <ol class="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <li v-for="(group, i) in APPLICATION_STATUS_GROUPS" :key="group.id">
            <p class="text-sm font-bold text-gray-900 dark:text-white">
              {{ i + 1 }}. {{ group.label }}
            </p>
            <dl class="mt-2 space-y-2">
              <div v-for="st in group.statuses" :key="st">
                <dt>
                  <span
                    class="inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                    :class="APPLICATION_STATUS_META[st].badgeClass"
                  >
                    {{ APPLICATION_STATUS_META[st].label }}
                  </span>
                </dt>
                <dd class="mt-0.5 text-xs text-gray-600 dark:text-gray-300">
                  {{ APPLICATION_STATUS_META[st].adminHint }}
                </dd>
              </div>
            </dl>
          </li>
        </ol>
      </details>
    </section>

    <!-- Tab per tahap, lalu status di dalam tahap itu -->
    <div class="space-y-2">
      <div class="flex flex-wrap gap-2">
        <button
          v-for="tab in [
            { id: 'all', label: 'Semua', value: '', count: summary?.total ?? 0 },
            ...APPLICATION_STATUS_GROUPS.map((g) => ({
              id: g.id,
              label: g.label,
              value: g.statuses.join(','),
              count: countOf(g.statuses),
            })),
          ]"
          :key="tab.id"
          type="button"
          :aria-pressed="(activeGroup?.id ?? 'all') === tab.id"
          class="inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          :class="
            (activeGroup?.id ?? 'all') === tab.id
              ? 'border-brand-600 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-950/50 dark:text-brand-200'
              : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300 dark:hover:bg-gray-900'
          "
          @click="setStatus(tab.value)"
        >
          <span>{{ tab.label }}</span>
          <span
            class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-gray-700 dark:bg-gray-800 dark:text-gray-200"
          >
            {{ tab.count }}
          </span>
        </button>
      </div>
      <div v-if="activeGroup && activeGroup.statuses.length > 1" class="flex flex-wrap gap-2">
        <button
          v-for="st in activeGroup.statuses"
          :key="st"
          type="button"
          :aria-pressed="filters.status === st"
          class="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          :class="
            filters.status === st
              ? APPLICATION_STATUS_META[st].badgeClass
              : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300 dark:hover:bg-gray-900'
          "
          @click="setStatus(filters.status === st ? activeGroup.statuses.join(',') : st)"
        >
          {{ APPLICATION_STATUS_META[st].label }}
          <span class="tabular-nums">{{ summary?.[st] ?? 0 }}</span>
        </button>
      </div>
    </div>

    <!-- Filters -->
    <div
      class="grid grid-cols-1 gap-3 rounded-2xl border bg-white p-4 dark:bg-gray-950 sm:grid-cols-2 lg:grid-cols-4"
    >
      <div class="relative">
        <Search
          class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-400"
          aria-hidden="true"
        />
        <input
          v-model="filters.search"
          type="search"
          placeholder="Cari nama, email, WA, kota..."
          class="w-full rounded-xl border bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-brand-500 dark:bg-gray-900"
          @input="filters.page = 1"
        />
      </div>

      <select
        v-model="filters.batch_id"
        aria-label="Filter batch"
        class="rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-900"
        @change="filters.page = 1"
      >
        <option value="">Semua Batch</option>
        <option v-for="batch in batches" :key="batch.id" :value="batch.id">
          {{ batch.title }}
        </option>
      </select>

      <select
        v-model="filters.background"
        aria-label="Filter latar belakang"
        class="rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-900"
        @change="filters.page = 1"
      >
        <option value="">Semua Latar Belakang</option>
        <option v-for="opt in BACKGROUND_OPTIONS" :key="opt.value" :value="opt.value">
          {{ opt.label }}
        </option>
      </select>

      <select
        v-model="filters.rate_unit"
        aria-label="Filter satuan rate"
        class="rounded-xl border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-900"
        @change="filters.page = 1"
      >
        <option value="">Semua Satuan Rate</option>
        <option v-for="opt in RATE_UNIT_OPTIONS" :key="opt.value" :value="opt.value">
          {{ opt.label }}
        </option>
      </select>
    </div>

    <!-- Ubah status beberapa orang sekaligus -->
    <section
      v-if="selectedApps.length > 0"
      aria-label="Ubah status yang dipilih"
      data-testid="bulk-status-bar"
      class="flex flex-wrap items-center gap-2 rounded-2xl border border-brand-300 bg-brand-50 p-3 text-sm dark:border-brand-800 dark:bg-brand-950/40"
    >
      <p class="mr-2 font-semibold text-gray-900 dark:text-white">
        {{ selectedApps.length }} orang dipilih
      </p>
      <p v-if="bulkOptions.length === 0" class="text-gray-700 dark:text-gray-300">
        Tidak ada langkah yang sah untuk semuanya. Pilih orang dengan status yang sama.
      </p>
      <BaseButton
        v-for="option in bulkOptions"
        :key="optionKey(option)"
        variant="outline"
        class="min-h-10"
        @click="askChange(selectedApps, option)"
      >
        {{ option.label }}
        <span v-if="option.seats_full" class="ml-1 text-amber-700 dark:text-amber-300">
          (kursi tidak cukup)
        </span>
      </BaseButton>
      <button
        type="button"
        class="min-h-10 px-2 font-semibold text-gray-700 hover:underline dark:text-gray-300"
        @click="selectedIds = []"
      >
        Batal pilih
      </button>
    </section>

    <p
      v-if="bulkError"
      role="alert"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
    >
      {{ bulkError }}
    </p>
    <div
      v-if="bulkResult"
      role="status"
      class="rounded-xl border bg-white px-4 py-3 text-sm text-gray-800 dark:bg-gray-950 dark:text-gray-200"
    >
      <p class="font-semibold">
        {{ bulkResult.updated }} orang diperbarui<template v-if="bulkResult.failed"
          >, {{ bulkResult.failed }} gagal</template
        >.
      </p>
      <ul v-if="bulkIssues.length" class="mt-1 list-disc space-y-0.5 pl-5">
        <li v-for="r in bulkIssues" :key="r.id">
          {{ r.full_name || 'Pendaftar' }}:
          {{ r.updated ? `status tersimpan, email belum terkirim: ${r.email_error}` : r.error }}
        </li>
      </ul>
    </div>

    <!-- Table States -->
    <div class="overflow-hidden rounded-2xl border bg-white dark:bg-gray-950">
      <div v-if="appsQuery.isPending.value" class="p-8 text-center text-sm text-gray-500">
        Memuat daftar pendaftar talent...
      </div>

      <div
        v-else-if="appsQuery.isError.value"
        role="alert"
        class="p-8 text-center text-sm text-red-700 dark:text-red-300"
      >
        <p>Gagal memuat daftar pendaftar talent.</p>
        <BaseButton class="mt-3" variant="secondary" @click="appsQuery.refetch()">
          Muat Ulang
        </BaseButton>
      </div>

      <div v-else-if="items.length === 0" class="p-10 text-center">
        <p class="text-sm font-semibold text-gray-900 dark:text-white">
          Belum ada pendaftar yang cocok dengan filter ini
        </p>
        <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
          Pendaftar yang menyelesaikan onboarding di {{ talentHost }} akan langsung muncul di sini.
        </p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-200 text-left text-sm dark:divide-gray-800">
          <thead
            class="bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-600 dark:bg-gray-900 dark:text-gray-300"
          >
            <tr>
              <th v-if="canManage" class="w-10 py-3 pl-4">
                <input
                  type="checkbox"
                  class="size-4 accent-brand-600"
                  aria-label="Pilih semua di halaman ini"
                  :checked="allSelected"
                  @change="toggleAll"
                />
              </th>
              <th class="px-4 py-3">Pendaftar</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3">Latar &amp; Minat Peran</th>
              <th class="px-4 py-3">Jam/Minggu</th>
              <th class="px-4 py-3">Harapan Rate Freelance</th>
              <th class="px-4 py-3">Tanggal Daftar</th>
              <th class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200 dark:divide-gray-800">
            <tr
              v-for="app in items"
              :key="app.id"
              class="hover:bg-gray-50/80 dark:hover:bg-gray-900/60"
            >
              <td v-if="canManage" class="py-3.5 pl-4">
                <input
                  v-model="selectedIds"
                  type="checkbox"
                  :value="app.id"
                  class="size-4 accent-brand-600"
                  :aria-label="`Pilih ${app.full_name}`"
                />
              </td>
              <td class="px-4 py-3.5">
                <p class="font-semibold text-gray-900 dark:text-white">{{ app.full_name }}</p>
                <p class="text-xs text-gray-500 dark:text-gray-400">{{ app.email }}</p>
                <p class="text-xs text-gray-500 dark:text-gray-400">
                  {{ app.city }} · {{ app.whatsapp }}
                </p>
              </td>
              <td class="px-4 py-3.5">
                <span
                  class="inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                  :class="APPLICATION_STATUS_META[app.status].badgeClass"
                >
                  {{ app.status_label }}
                </span>
                <span
                  v-if="app.data_deletion_requested_at"
                  class="mt-1 block text-[11px] font-semibold text-red-600 dark:text-red-400"
                >
                  Minta hapus data
                </span>
              </td>
              <td class="px-4 py-3.5">
                <p class="font-medium text-gray-800 dark:text-gray-200">
                  {{ backgroundLabel(app.background) }}
                </p>
                <p class="text-xs text-gray-500 dark:text-gray-400">
                  {{ roleInterestLabel(app.role_interest) }}
                </p>
              </td>
              <td class="px-4 py-3.5 font-medium tabular-nums text-gray-800 dark:text-gray-200">
                {{ app.weekly_hours }} jam
              </td>
              <td class="px-4 py-3.5">
                <p class="font-semibold tabular-nums text-brand-700 dark:text-brand-300">
                  {{ formatExpectedRate(app.expected_rate_amount, app.expected_rate_unit) }}
                </p>
                <p
                  v-if="app.rate_notes"
                  class="mt-0.5 max-w-[220px] truncate text-xs text-gray-500 dark:text-gray-400"
                  :title="app.rate_notes"
                >
                  {{ app.rate_notes }}
                </p>
              </td>
              <td class="px-4 py-3.5 text-xs tabular-nums text-gray-600 dark:text-gray-400">
                {{ formatDateShort(app.created_at) }}
              </td>
              <td class="px-4 py-3.5 text-right">
                <button
                  type="button"
                  class="inline-flex min-h-9 items-center rounded-lg border border-gray-200 px-3 text-xs font-semibold text-gray-800 hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:text-gray-100 dark:hover:bg-gray-800"
                  @click="openReview(app)"
                >
                  Tinjau
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div
        v-if="total > filters.per_page"
        class="flex items-center justify-between border-t px-4 py-3 text-xs text-gray-600 dark:text-gray-400"
      >
        <span>Halaman {{ filters.page }} dari {{ totalPages }} ({{ total }} pendaftar)</span>
        <div class="flex gap-2">
          <BaseButton
            variant="secondary"
            :disabled="filters.page <= 1"
            @click="filters.page = Math.max(1, filters.page - 1)"
          >
            Sebelumnya
          </BaseButton>
          <BaseButton
            variant="secondary"
            :disabled="filters.page >= totalPages"
            @click="filters.page = Math.min(totalPages, filters.page + 1)"
          >
            Berikutnya
          </BaseButton>
        </div>
      </div>
    </div>

    <!-- Detail & Review Drawer/Modal -->
    <div
      v-if="selectedApp"
      class="fixed inset-0 z-50 flex justify-end bg-gray-950/50"
      role="dialog"
      aria-modal="true"
      aria-label="Detail pendaftar talent"
      @click.self="closeReview"
    >
      <div class="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl dark:bg-gray-950">
        <div class="flex items-center justify-between border-b px-6 py-4">
          <div>
            <p class="text-xs text-gray-500 dark:text-gray-400">{{ selectedApp.batch_title }}</p>
            <h2 class="text-lg font-bold text-gray-900 dark:text-white">
              {{ selectedApp.full_name }}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup panel tinjau"
            class="grid size-10 place-items-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-900"
            @click="closeReview"
          >
            <X class="size-5" aria-hidden="true" />
          </button>
        </div>

        <div class="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
          <!-- Keputusan -->
          <section class="space-y-3" aria-label="Status peserta">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                :class="APPLICATION_STATUS_META[selectedApp.status].badgeClass"
                data-testid="review-current-status"
              >
                {{ selectedApp.status_label }}
              </span>
              <span class="text-gray-600 dark:text-gray-300">
                {{ APPLICATION_STATUS_META[selectedApp.status].adminHint }}
              </span>
            </div>

            <template v-if="canManage">
              <div v-if="selectedApp.next_options.length" data-testid="next-options">
                <h3 class="font-semibold text-gray-900 dark:text-white">Langkah berikutnya</h3>
                <div class="mt-2 flex flex-wrap gap-2">
                  <BaseButton
                    v-for="option in selectedApp.next_options"
                    :key="optionKey(option)"
                    variant="outline"
                    class="min-h-10"
                    @click="askChange([selectedApp], option)"
                  >
                    {{ option.label }}
                    <span v-if="option.seats_full" class="ml-1 text-amber-700 dark:text-amber-300">
                      (kursi penuh {{ selectedApp.seats_taken }}/{{ selectedApp.batch_capacity }})
                    </span>
                  </BaseButton>
                </div>
              </div>
              <p v-else class="text-gray-600 dark:text-gray-300">
                Ini status akhir. Tidak ada langkah berikutnya di batch ini.
              </p>

              <details
                v-if="selectedApp.correction_options.length"
                data-testid="correction-options"
              >
                <summary
                  class="min-h-8 cursor-pointer font-semibold text-gray-700 dark:text-gray-300"
                >
                  Koreksi salah klik
                </summary>
                <div class="mt-2 flex flex-wrap gap-2">
                  <BaseButton
                    v-for="option in selectedApp.correction_options"
                    :key="optionKey(option)"
                    variant="outline"
                    class="min-h-10"
                    @click="askChange([selectedApp], option, true)"
                  >
                    {{ option.label }}
                    <span v-if="option.seats_full" class="ml-1 text-amber-700 dark:text-amber-300">
                      (kursi penuh {{ selectedApp.seats_taken }}/{{ selectedApp.batch_capacity }})
                    </span>
                  </BaseButton>
                </div>
              </details>
            </template>

            <p
              v-if="reviewMessage"
              role="status"
              class="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 font-medium text-teal-900 dark:border-teal-900/50 dark:bg-teal-950/40 dark:text-teal-200"
            >
              {{ reviewMessage }}
            </p>
            <p
              v-if="reviewError"
              role="alert"
              class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
            >
              {{ reviewError }}
            </p>
          </section>

          <form v-if="canManage" class="space-y-2 border-t pt-4" @submit.prevent="saveNotes">
            <label for="admin-notes" class="block font-semibold text-gray-900 dark:text-white">
              Catatan admin (tidak tampil ke peserta)
            </label>
            <textarea
              id="admin-notes"
              v-model="reviewNotes"
              rows="3"
              maxlength="4000"
              class="w-full rounded-xl border bg-white px-3 py-2 text-sm dark:bg-gray-900"
            />
            <BaseButton
              type="submit"
              variant="outline"
              :disabled="isSaving || reviewNotes === selectedApp.admin_notes"
            >
              Simpan catatan
            </BaseButton>
          </form>

          <!-- Rate highlight -->
          <div
            class="rounded-xl border border-brand-200 bg-brand-50/60 p-4 dark:border-brand-800 dark:bg-brand-950/30"
          >
            <p
              class="text-xs font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-300"
            >
              Harapan Rate Freelance Solution Engineer
            </p>
            <p class="mt-1 text-xl font-bold tabular-nums text-gray-900 dark:text-white">
              {{
                formatExpectedRate(selectedApp.expected_rate_amount, selectedApp.expected_rate_unit)
              }}
            </p>
            <p
              v-if="selectedApp.rate_notes"
              class="mt-1.5 text-xs text-gray-700 dark:text-gray-300"
            >
              Catatan preferensi: {{ selectedApp.rate_notes }}
            </p>
          </div>

          <dl class="grid gap-3 sm:grid-cols-2">
            <div>
              <dt class="text-xs text-gray-500">Email</dt>
              <dd class="font-medium">{{ selectedApp.email }}</dd>
            </div>
            <div>
              <dt class="text-xs text-gray-500">WhatsApp</dt>
              <dd class="flex items-center gap-2 font-medium">
                <span>{{ selectedApp.whatsapp }}</span>
                <a
                  v-if="whatsappUrl(selectedApp.whatsapp)"
                  :href="whatsappUrl(selectedApp.whatsapp)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                >
                  Chat WA
                  <ExternalLink class="size-3" aria-hidden="true" />
                </a>
              </dd>
            </div>
            <div>
              <dt class="text-xs text-gray-500">Kota</dt>
              <dd class="font-medium">{{ selectedApp.city }}</dd>
            </div>
            <div>
              <dt class="text-xs text-gray-500">Jam Luang</dt>
              <dd class="font-medium tabular-nums">{{ selectedApp.weekly_hours }} jam / minggu</dd>
            </div>
            <div>
              <dt class="text-xs text-gray-500">Latar Belakang</dt>
              <dd class="font-medium">{{ backgroundLabel(selectedApp.background) }}</dd>
            </div>
            <div>
              <dt class="text-xs text-gray-500">Minat Peran</dt>
              <dd class="font-medium">{{ roleInterestLabel(selectedApp.role_interest) }}</dd>
            </div>
          </dl>

          <div class="space-y-3 border-t pt-4">
            <div>
              <p class="text-xs font-semibold text-gray-500">Perangkat &amp; Koneksi</p>
              <p class="mt-1 text-gray-800 dark:text-gray-200">{{ selectedApp.device_specs }}</p>
            </div>
            <div v-if="selectedApp.experience_summary">
              <p class="text-xs font-semibold text-gray-500">Pengalaman Terkait</p>
              <p class="mt-1 whitespace-pre-line text-gray-800 dark:text-gray-200">
                {{ selectedApp.experience_summary }}
              </p>
            </div>
            <div>
              <p class="text-xs font-semibold text-gray-500">Alasan Mengikuti Bootcamp</p>
              <p class="mt-1 whitespace-pre-line text-gray-800 dark:text-gray-200">
                {{ selectedApp.motivation }}
              </p>
            </div>
            <div v-if="selectedApp.portfolio_url">
              <p class="text-xs font-semibold text-gray-500">Portofolio</p>
              <a
                :href="selectedApp.portfolio_url"
                target="_blank"
                rel="noopener noreferrer"
                class="mt-1 inline-flex items-center gap-1 text-brand-600 hover:underline"
              >
                {{ selectedApp.portfolio_url }}
                <ExternalLink class="size-3.5" aria-hidden="true" />
              </a>
            </div>
            <div
              class="rounded-xl bg-gray-50 p-3 text-xs text-gray-600 dark:bg-gray-900 dark:text-gray-400"
            >
              <p>Usia 18+: {{ selectedApp.is_age_18_plus ? 'Ya' : 'Tidak' }}</p>
              <p>Persetujuan seleksi: {{ formatDateTime(selectedApp.consent_selection_at) }}</p>
              <p>
                Persetujuan penawaran ke klien:
                {{ selectedApp.consent_client_sharing ? 'Disetujui' : 'Belum / Tidak' }}
              </p>
              <p v-if="selectedApp.data_deletion_requested_at" class="font-semibold text-red-600">
                Permintaan hapus data: {{ formatDateTime(selectedApp.data_deletion_requested_at) }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <StatusChangeDialog
      :change="change"
      :loading="isSaving"
      @cancel="cancelChange"
      @confirm="confirmChange"
    />
  </div>
</template>
