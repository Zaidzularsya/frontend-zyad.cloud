<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { Download, ExternalLink, Search, X } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useAuthStore } from '@/stores/auth.store'

import { talentApi } from '../api/talent.api'
import {
  useAdminTalentApplicationsQuery,
  useAdminTalentBatchesQuery,
  useUpdateTalentStatusMutation,
} from '../api/talent.queries'
import { APPLICATION_STATUS_META, BACKGROUND_OPTIONS, RATE_UNIT_OPTIONS } from '../constants'
import type { AdminTalentApplication, TalentApplicationStatus } from '../types'
import {
  backgroundLabel,
  formatDateShort,
  formatDateTime,
  formatExpectedRate,
  roleInterestLabel,
  whatsappUrl,
} from '../utils/format'

const auth = useAuthStore()
const canManage = computed(() => auth.can('platform.talent.manage'))
const canExport = computed(() => auth.can('platform.talent.export'))

const filters = reactive({
  batch_id: '',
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

const selectedApp = ref<AdminTalentApplication | null>(null)
const reviewStatus = ref<TalentApplicationStatus>('registered')
const reviewNotes = ref('')
const notifyEmail = ref(true)
const reviewMessage = ref('')
const reviewError = ref('')
const isExporting = ref(false)
const exportError = ref('')

const summary = computed(
  () =>
    appsQuery.data.value?.summary ?? {
      total: 0,
      registered: 0,
      invited: 0,
      accepted: 0,
      waitlisted: 0,
      rejected: 0,
    },
)
const items = computed(() => appsQuery.data.value?.items ?? [])
const total = computed(() => appsQuery.data.value?.total ?? 0)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / filters.per_page)))

const STATUS_TABS: ReadonlyArray<{
  value: string
  label: string
  countKey: keyof typeof summary.value
}> = [
  { value: '', label: 'Semua', countKey: 'total' },
  { value: 'registered', label: 'Terdaftar', countKey: 'registered' },
  { value: 'invited', label: 'Diundang Seleksi', countKey: 'invited' },
  { value: 'accepted', label: 'Diterima', countKey: 'accepted' },
  { value: 'waitlisted', label: 'Cadangan', countKey: 'waitlisted' },
  { value: 'rejected', label: 'Belum Diterima', countKey: 'rejected' },
]

function openReview(app: AdminTalentApplication) {
  selectedApp.value = app
  reviewStatus.value = app.status
  reviewNotes.value = app.admin_notes
  notifyEmail.value = true
  reviewMessage.value = ''
  reviewError.value = ''
}

function closeReview() {
  selectedApp.value = null
}

async function saveReview() {
  if (!selectedApp.value) return
  reviewMessage.value = ''
  reviewError.value = ''
  try {
    const res = await statusMutation.mutateAsync({
      id: selectedApp.value.id,
      payload: {
        status: reviewStatus.value,
        admin_notes: reviewNotes.value,
        notify_email: notifyEmail.value,
      },
    })
    selectedApp.value = res.application
    if (res.email_error) {
      reviewMessage.value = `Status tersimpan, tetapi email belum terkirim: ${res.email_error}`
    } else if (res.email_notified) {
      reviewMessage.value = 'Status tersimpan dan email pemberitahuan telah dikirim ke pendaftar.'
    } else {
      reviewMessage.value = 'Status dan catatan admin berhasil disimpan.'
    }
  } catch {
    reviewError.value = 'Gagal memperbarui status pendaftar.'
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
  if (event.key === 'Escape' && selectedApp.value) {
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
          Tinjau profil pendaftar, harapan rate freelance Solution Engineer, ubah status seleksi,
          dan ekspor CSV.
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

    <!-- Real status count filter tabs -->
    <div class="flex flex-wrap gap-2">
      <button
        v-for="tab in STATUS_TABS"
        :key="tab.value || 'all'"
        type="button"
        class="inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        :class="
          filters.status === tab.value
            ? 'border-brand-600 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-950/50 dark:text-brand-200'
            : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300 dark:hover:bg-gray-900'
        "
        @click="
          () => {
            filters.status = tab.value
            filters.page = 1
          }
        "
      >
        <span>{{ tab.label }}</span>
        <span
          class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-gray-700 dark:bg-gray-800 dark:text-gray-200"
        >
          {{ summary[tab.countKey] }}
        </span>
      </button>
    </div>

    <!-- Filters -->
    <div
      class="grid gap-3 rounded-2xl border bg-white p-4 dark:bg-gray-950 sm:grid-cols-2 lg:grid-cols-4"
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
        <option v-for="batch in batchesQuery.data.value ?? []" :key="batch.id" :value="batch.id">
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
          Pendaftar yang menyelesaikan onboarding di talent.zyad.online akan langsung muncul di
          sini.
        </p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-200 text-left text-sm dark:divide-gray-800">
          <thead
            class="bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-600 dark:bg-gray-900 dark:text-gray-300"
          >
            <tr>
              <th class="px-4 py-3">Pendaftar</th>
              <th class="px-4 py-3">Latar &amp; Minat Peran</th>
              <th class="px-4 py-3">Jam/Minggu</th>
              <th class="px-4 py-3">Harapan Rate Freelance</th>
              <th class="px-4 py-3">Status</th>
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
              <td class="px-4 py-3.5">
                <p class="font-semibold text-gray-900 dark:text-white">{{ app.full_name }}</p>
                <p class="text-xs text-gray-500 dark:text-gray-400">{{ app.email }}</p>
                <p class="text-xs text-gray-500 dark:text-gray-400">
                  {{ app.city }} · {{ app.whatsapp }}
                </p>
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
              <td class="px-4 py-3.5">
                <span
                  class="inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                  :class="APPLICATION_STATUS_META[app.status].badgeClass"
                >
                  {{ APPLICATION_STATUS_META[app.status].label }}
                </span>
                <span
                  v-if="app.data_deletion_requested_at"
                  class="mt-1 block text-[11px] font-semibold text-red-600 dark:text-red-400"
                >
                  Minta hapus data
                </span>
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

          <!-- Status update form (Super Admin) -->
          <form v-if="canManage" class="space-y-4 border-t pt-4" @submit.prevent="saveReview">
            <h3 class="text-sm font-semibold text-gray-900 dark:text-white">
              Keputusan &amp; Catatan Internal
            </h3>

            <div>
              <label
                for="admin-status"
                class="block text-xs font-semibold text-gray-600 dark:text-gray-300"
              >
                Status Pendaftaran
              </label>
              <select
                id="admin-status"
                v-model="reviewStatus"
                class="mt-1 w-full rounded-xl border bg-white px-3 py-2.5 text-sm dark:bg-gray-900"
              >
                <option value="registered">Terdaftar</option>
                <option value="invited">Diundang Seleksi</option>
                <option value="accepted">Diterima</option>
                <option value="waitlisted">Cadangan</option>
                <option value="rejected">Belum Diterima</option>
              </select>
            </div>

            <div>
              <label
                for="admin-notes"
                class="block text-xs font-semibold text-gray-600 dark:text-gray-300"
              >
                Catatan Admin (tidak pernah tampil ke peserta)
              </label>
              <textarea
                id="admin-notes"
                v-model="reviewNotes"
                rows="3"
                maxlength="4000"
                placeholder="Catatan hasil review profil, kecocokan peran tim, atau jadwal wawancara..."
                class="mt-1 w-full rounded-xl border bg-white px-3 py-2 text-sm dark:bg-gray-900"
              />
            </div>

            <label class="flex items-center gap-2.5 text-xs text-gray-700 dark:text-gray-300">
              <input
                v-model="notifyEmail"
                type="checkbox"
                class="size-4 rounded accent-brand-600"
              />
              <span>Kirim email pemberitahuan pembaruan status ke {{ selectedApp.email }}</span>
            </label>

            <p
              v-if="reviewMessage"
              role="status"
              class="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-900 dark:border-teal-900/50 dark:bg-teal-950/40 dark:text-teal-200"
            >
              {{ reviewMessage }}
            </p>
            <p
              v-if="reviewError"
              role="alert"
              class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
            >
              {{ reviewError }}
            </p>

            <div class="flex justify-end gap-2">
              <BaseButton type="button" variant="secondary" @click="closeReview">Tutup</BaseButton>
              <BaseButton type="submit" :disabled="statusMutation.isPending.value">
                {{ statusMutation.isPending.value ? 'Menyimpan...' : 'Simpan Keputusan' }}
              </BaseButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
</template>
