<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useQueryClient } from '@tanstack/vue-query'
import { Check, Inbox, RefreshCw, RotateCcw, Search } from 'lucide-vue-next'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import DataPagination from '@/components/ui/DataPagination.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import { useToast } from '@/components/ui/toast'
import { useConfirm } from '@/components/ui/useConfirm'
import { useHiddenFeatures } from '@/features/entitlements/composables/useHiddenFeatures'
import SubmissionDetailDrawer from '@/features/landing/builder/components/SubmissionDetailDrawer.vue'
import { landingApi } from '@/features/landing/shared/api/landing.api'
import type {
  CrmSyncStatus,
  LandingPage,
  LandingSubmission,
} from '@/features/landing/shared/types/landing.types'
import { tenantConsoleQueryKeys } from '@/features/tenant-console/api/dashboard.queries'
import { formatDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth.store'

const inboxStatusMeta: Record<string, { label: string; tone: Tone }> = {
  new: { label: 'Baru', tone: 'warning' },
  contacted: { label: 'Sudah ditinjau', tone: 'info' },
  qualified: { label: 'Terverifikasi', tone: 'info' },
  converted: { label: 'Masuk CRM', tone: 'success' },
  rejected: { label: 'Ditolak', tone: 'neutral' },
  spam: { label: 'Spam', tone: 'danger' },
  archived: { label: 'Arsip', tone: 'neutral' },
}

const crmStatusLabels: Record<CrmSyncStatus, string> = {
  created: 'Lead dibuat',
  merged: 'Digabung ke lead',
  skipped: 'Tidak dikirim',
  failed: 'Gagal',
}

const crmStatusClasses: Record<CrmSyncStatus, string> = {
  created: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  merged: 'bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
  skipped: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  failed: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300',
}

const statusFilterOptions = [
  { value: '', label: 'Semua status' },
  { value: 'new', label: 'Baru' },
  { value: 'contacted', label: 'Sudah ditinjau' },
  { value: 'converted', label: 'Masuk CRM' },
  { value: 'archived', label: 'Arsip' },
  { value: 'spam', label: 'Spam' },
] as const

const crmFilterOptions: Array<{ value: CrmSyncStatus | ''; label: string }> = [
  { value: '', label: 'Semua sinkron CRM' },
  { value: 'failed', label: 'Gagal sinkron' },
  { value: 'created', label: 'Lead dibuat' },
  { value: 'merged', label: 'Digabung ke lead' },
  { value: 'skipped', label: 'Tidak dikirim' },
]

const validStatusFilters = new Set(statusFilterOptions.map((item) => item.value))

const route = useRoute()
const auth = useAuthStore()
const queryClient = useQueryClient()
const toast = useToast()
const confirmDialog = useConfirm()
const isFeatureHidden = useHiddenFeatures()

const submissions = ref<LandingSubmission[]>([])
const pages = ref<LandingPage[]>([])
const loading = ref(false)
const errorMessage = ref('')
const actionError = ref('')
const retryingId = ref('')
const statusUpdatingId = ref('')
const deletingId = ref('')
const selectedSubmission = ref<LandingSubmission | null>(null)

function readInitialStatus(): string {
  const raw = Array.isArray(route.query?.status) ? route.query.status[0] : route.query?.status
  const normalized = typeof raw === 'string' ? raw.trim() : ''
  return validStatusFilters.has(normalized as (typeof statusFilterOptions)[number]['value'])
    ? normalized
    : ''
}

const searchInput = ref('')
const debouncedSearch = ref('')
const statusFilter = ref(readInitialStatus())
const pageFilter = ref('')
const crmFilter = ref<CrmSyncStatus | ''>('')
const currentPage = ref(1)
const perPage = ref(20)
const totalItems = ref(0)

let searchTimer: ReturnType<typeof setTimeout> | undefined

const isPlatformMode = computed(() => String(route.name ?? '').startsWith('platform-'))
const canUpdate = computed(() => auth.can('landing.submission.update'))
const canDelete = computed(() => auth.can('landing.submission.delete'))
const canOpenLead = computed(() => auth.can('lead.read'))
const leadRouteName = computed(() =>
  isPlatformMode.value ? 'platform-crm-lead-detail' : 'crm-lead-detail',
)
const showCrmColumn = computed(() => {
  if (isPlatformMode.value) return true
  if (!isFeatureHidden('crm.enabled')) return true
  return submissions.value.some((item) => item.crm_sync_status !== 'skipped')
})
const pageDescription = computed(() =>
  showCrmColumn.value
    ? 'Kotak masuk formulir dari situs Anda, tindak lanjut status, dan pemulihan sinkron ke Leads CRM.'
    : 'Kotak masuk pesan dan data formulir yang dikirim pengunjung situs Anda.',
)
const hasActiveFilters = computed(
  () =>
    Boolean(debouncedSearch.value) ||
    Boolean(statusFilter.value) ||
    Boolean(pageFilter.value) ||
    Boolean(crmFilter.value),
)
const pageTitles = computed(() => new Map(pages.value.map((page) => [page.id, page.title])))

function field(row: LandingSubmission, key: string): string {
  const value = row.submitted_data[key]
  return typeof value === 'string' && value.trim() ? value.trim() : ''
}

function senderName(row: LandingSubmission): string {
  return field(row, 'name') || field(row, 'full_name') || '-'
}

function senderContact(row: LandingSubmission): string {
  const email = field(row, 'email')
  const phone = field(row, 'phone') || field(row, 'whatsapp')
  if (email && phone) return `${email} · ${phone}`
  return email || phone || '-'
}

function pageTitle(row: LandingSubmission): string {
  return pageTitles.value.get(row.landing_page_id) || '-'
}

function inboxBadgeFor(status: string): { label: string; tone: Tone } {
  return inboxStatusMeta[status] ?? { label: status || 'Baru', tone: 'neutral' }
}

function invalidateSubmissionCounters() {
  void queryClient.invalidateQueries({ queryKey: tenantConsoleQueryKeys.newSubmissionsCount })
  void queryClient.invalidateQueries({ queryKey: ['platform-dashboard', 'new-submissions-count'] })
}

async function load() {
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await landingApi.listSubmissions({
      page: currentPage.value,
      per_page: perPage.value,
      ...(pageFilter.value ? { landing_page_id: pageFilter.value } : {}),
      ...(statusFilter.value ? { status: statusFilter.value } : {}),
      ...(crmFilter.value ? { crm_sync_status: crmFilter.value } : {}),
      ...(debouncedSearch.value ? { search: debouncedSearch.value } : {}),
    })
    submissions.value = response.data
    totalItems.value = response.meta.total
    if (selectedSubmission.value) {
      const refreshed = response.data.find((item) => item.id === selectedSubmission.value?.id)
      if (refreshed) selectedSubmission.value = refreshed
    }
  } catch {
    errorMessage.value = 'Gagal memuat kiriman formulir. Periksa koneksi Anda lalu coba lagi.'
    submissions.value = []
    totalItems.value = 0
  } finally {
    loading.value = false
  }
}

async function loadPages() {
  try {
    const response = await landingApi.getPages({ per_page: 100 })
    pages.value = response.data
  } catch {
    // Filter halaman hanya pelengkap; kotak masuk tetap bisa dipakai tanpa daftar halaman.
    pages.value = []
  }
}

function onFilterChange() {
  currentPage.value = 1
  void load()
}

function resetFilters() {
  clearTimeout(searchTimer)
  searchInput.value = ''
  debouncedSearch.value = ''
  statusFilter.value = ''
  pageFilter.value = ''
  crmFilter.value = ''
  currentPage.value = 1
  void load()
}

function onPageChange(nextPage: number) {
  currentPage.value = nextPage
  void load()
}

function onPerPageChange(nextPerPage: number) {
  perPage.value = nextPerPage
  currentPage.value = 1
  void load()
}

function openDetail(row: LandingSubmission) {
  selectedSubmission.value = row
}

function onRowClick(row: LandingSubmission, event: MouseEvent) {
  const target = event.target as HTMLElement | null
  if (target?.closest('a, button')) return
  openDetail(row)
}

function applyUpdatedRow(updated: LandingSubmission) {
  submissions.value = submissions.value.map((item) => (item.id === updated.id ? updated : item))
  if (selectedSubmission.value?.id === updated.id) {
    selectedSubmission.value = updated
  }
}

async function updateStatus(row: LandingSubmission, nextStatus: string) {
  statusUpdatingId.value = row.id
  actionError.value = ''
  try {
    const updated = await landingApi.updateSubmissionStatus(row.id, nextStatus)
    applyUpdatedRow(updated)
    invalidateSubmissionCounters()
    toast.success(`Status kiriman diubah menjadi ${inboxBadgeFor(updated.status).label}.`)
    if (statusFilter.value && updated.status !== statusFilter.value) {
      await load()
    }
  } catch {
    actionError.value = 'Gagal memperbarui status kiriman formulir.'
  } finally {
    statusUpdatingId.value = ''
  }
}

async function retry(row: LandingSubmission) {
  retryingId.value = row.id
  actionError.value = ''
  try {
    const updated = await landingApi.retrySubmissionCrmSync(row.id)
    applyUpdatedRow(updated)
    invalidateSubmissionCounters()
    if (updated.crm_sync_status === 'created' || updated.crm_sync_status === 'merged') {
      toast.success('Kiriman berhasil disinkronkan ke Leads CRM.')
      if (statusFilter.value && updated.status !== statusFilter.value) {
        await load()
      }
    }
  } catch {
    actionError.value = 'Gagal mengirim ulang kiriman ke CRM.'
  } finally {
    retryingId.value = ''
  }
}

async function handleDelete(row: LandingSubmission) {
  const confirmed = await confirmDialog.ask({
    title: 'Hapus kiriman formulir?',
    message: `Kiriman dari ${senderName(row)} akan dihapus dari kotak masuk. Tindakan ini tidak menghapus Lead CRM yang sudah terbentuk.`,
    confirmLabel: 'Hapus kiriman',
    tone: 'danger',
  })
  if (!confirmed) return

  deletingId.value = row.id
  actionError.value = ''
  try {
    await landingApi.deleteSubmission(row.id)
    if (selectedSubmission.value?.id === row.id) {
      selectedSubmission.value = null
    }
    invalidateSubmissionCounters()
    toast.success('Kiriman formulir berhasil dihapus.')
    if (submissions.value.length === 1 && currentPage.value > 1) {
      currentPage.value -= 1
    }
    await load()
  } catch {
    actionError.value = 'Gagal menghapus kiriman formulir.'
  } finally {
    deletingId.value = ''
  }
}

watch(searchInput, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    const trimmed = value.trim()
    if (trimmed === debouncedSearch.value) return
    debouncedSearch.value = trimmed
    currentPage.value = 1
    void load()
  }, 300)
})

watch(
  () => route.query?.status,
  () => {
    const next = readInitialStatus()
    if (next !== statusFilter.value) {
      statusFilter.value = next
      currentPage.value = 1
      void load()
    }
  },
)

onMounted(() => {
  void loadPages()
  void load()
})

onBeforeUnmount(() => {
  clearTimeout(searchTimer)
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader title="Kiriman Formulir" :description="pageDescription">
      <BaseButton variant="secondary" :disabled="loading" @click="load">
        <RefreshCw class="size-4" :class="{ 'animate-spin': loading }" />
        Muat ulang
      </BaseButton>
    </PageHeader>

    <BaseCard class="!p-0">
      <div
        class="grid grid-cols-1 gap-3 border-b border-gray-200 p-4 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end dark:border-gray-800"
      >
        <label
          class="block text-xs font-medium text-gray-600 lg:min-w-64 lg:flex-1 dark:text-gray-400"
        >
          Cari kiriman
          <span class="relative mt-1 block">
            <Search
              class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-400"
            />
            <input
              v-model="searchInput"
              type="search"
              placeholder="Nama, email, WhatsApp, atau isi pesan..."
              class="w-full rounded-xl border border-gray-200 bg-white py-2 pr-3 pl-9 text-sm text-gray-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
            />
          </span>
        </label>

        <label class="block text-xs font-medium text-gray-600 dark:text-gray-400">
          Status kotak masuk
          <select
            v-model="statusFilter"
            class="mt-1 block w-full min-w-44 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
            @change="onFilterChange"
          >
            <option v-for="option in statusFilterOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>

        <label class="block text-xs font-medium text-gray-600 dark:text-gray-400">
          Halaman
          <select
            v-model="pageFilter"
            class="mt-1 block w-full min-w-44 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
            @change="onFilterChange"
          >
            <option value="">Semua halaman</option>
            <option v-for="page in pages" :key="page.id" :value="page.id">{{ page.title }}</option>
          </select>
        </label>

        <label
          v-if="showCrmColumn"
          class="block text-xs font-medium text-gray-600 dark:text-gray-400"
        >
          Sinkron CRM
          <select
            v-model="crmFilter"
            class="mt-1 block w-full min-w-44 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
            @change="onFilterChange"
          >
            <option v-for="option in crmFilterOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>

        <BaseButton v-if="hasActiveFilters" variant="outline" class="!py-2" @click="resetFilters">
          <RotateCcw class="size-4" />
          Reset filter
        </BaseButton>
      </div>

      <p
        v-if="actionError"
        role="alert"
        class="mx-4 mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
      >
        {{ actionError }}
      </p>

      <div
        v-if="loading"
        role="status"
        class="p-10 text-center text-sm text-gray-500 dark:text-gray-400"
      >
        Memuat kiriman formulir...
      </div>

      <div
        v-else-if="errorMessage"
        role="alert"
        class="flex flex-col items-center justify-center gap-3 p-10 text-center"
      >
        <p class="text-sm text-red-700 dark:text-red-400">{{ errorMessage }}</p>
        <BaseButton variant="secondary" @click="load">Coba lagi</BaseButton>
      </div>

      <EmptyState
        v-else-if="submissions.length === 0 && hasActiveFilters"
        :icon="Inbox"
        title="Tidak ada kiriman yang cocok"
        description="Coba ubah kata kunci pencarian atau pilih filter status dan halaman lainnya."
      >
        <BaseButton variant="secondary" @click="resetFilters">Reset filter</BaseButton>
      </EmptyState>

      <EmptyState
        v-else-if="submissions.length === 0"
        :icon="Inbox"
        title="Belum ada kiriman formulir"
        description="Kiriman dari formulir yang Anda pasang di halaman situs akan muncul otomatis di sini."
      />

      <div v-else class="overflow-x-auto">
        <table class="w-full min-w-[52rem] text-left text-sm">
          <thead
            class="border-b border-gray-200 bg-gray-50/70 text-xs uppercase text-gray-500 dark:border-gray-800 dark:bg-gray-900/60 dark:text-gray-400"
          >
            <tr>
              <th scope="col" class="px-4 py-3">Waktu</th>
              <th scope="col" class="px-4 py-3">Pengirim</th>
              <th scope="col" class="px-4 py-3">Halaman</th>
              <th scope="col" class="px-4 py-3">Status</th>
              <th v-if="showCrmColumn" scope="col" class="px-4 py-3">Sinkron CRM</th>
              <th scope="col" class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-800">
            <tr
              v-for="row in submissions"
              :key="row.id"
              class="cursor-pointer transition-colors hover:bg-gray-50/80 dark:hover:bg-gray-800/40"
              @click="onRowClick(row, $event)"
            >
              <td class="whitespace-nowrap px-4 py-3 text-gray-600 tabular-nums dark:text-gray-300">
                {{ formatDate(row.submitted_at) }}
              </td>
              <td class="px-4 py-3">
                <p class="font-medium text-gray-900 dark:text-white">{{ senderName(row) }}</p>
                <p class="text-xs text-gray-500 dark:text-gray-400">{{ senderContact(row) }}</p>
              </td>
              <td class="px-4 py-3 text-gray-700 dark:text-gray-300">{{ pageTitle(row) }}</td>
              <td class="px-4 py-3">
                <StatusBadge
                  :tone="inboxBadgeFor(row.status).tone"
                  :label="inboxBadgeFor(row.status).label"
                />
              </td>
              <td v-if="showCrmColumn" class="px-4 py-3">
                <div class="flex flex-wrap items-center gap-2">
                  <span
                    class="inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium"
                    :class="crmStatusClasses[row.crm_sync_status]"
                    :title="row.crm_sync_error ?? undefined"
                  >
                    <RouterLink
                      v-if="
                        canOpenLead &&
                        row.crm_lead_id &&
                        (row.crm_sync_status === 'created' || row.crm_sync_status === 'merged')
                      "
                      :to="{ name: leadRouteName, params: { id: row.crm_lead_id } }"
                      class="underline"
                    >
                      {{ crmStatusLabels[row.crm_sync_status] }}
                    </RouterLink>
                    <template v-else>{{ crmStatusLabels[row.crm_sync_status] }}</template>
                  </span>
                  <BaseButton
                    v-if="row.crm_sync_status === 'failed' && canUpdate"
                    variant="outline"
                    class="!px-2.5 !py-1 !text-xs"
                    :disabled="retryingId === row.id"
                    @click="retry(row)"
                  >
                    Kirim ulang ke CRM
                  </BaseButton>
                </div>
                <p
                  v-if="row.crm_sync_status === 'failed' && row.crm_sync_error"
                  class="mt-1 text-xs text-red-700 dark:text-red-400"
                >
                  {{ row.crm_sync_error }}
                </p>
              </td>
              <td class="px-4 py-3">
                <div class="flex justify-end gap-2">
                  <BaseButton
                    v-if="row.status === 'new' && canUpdate"
                    variant="outline"
                    class="!px-2.5 !py-1.5 !text-xs"
                    :disabled="statusUpdatingId === row.id"
                    @click="updateStatus(row, 'contacted')"
                  >
                    <Check class="size-3.5" />
                    Tandai ditinjau
                  </BaseButton>
                  <BaseButton
                    variant="secondary"
                    class="!px-3 !py-1.5 !text-xs"
                    @click="openDetail(row)"
                  >
                    Detail
                  </BaseButton>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <DataPagination
        v-if="!loading && !errorMessage && totalItems > 0"
        :page="currentPage"
        :per-page="perPage"
        :total="totalItems"
        item-label="kiriman"
        @update:page="onPageChange"
        @update:per-page="onPerPageChange"
      />
    </BaseCard>

    <SubmissionDetailDrawer
      :submission="selectedSubmission"
      :page-title="selectedSubmission ? pageTitle(selectedSubmission) : '-'"
      :show-crm="showCrmColumn"
      :can-update="canUpdate"
      :can-delete="canDelete"
      :can-open-lead="canOpenLead"
      :lead-route-name="leadRouteName"
      :status-updating="Boolean(selectedSubmission && statusUpdatingId === selectedSubmission.id)"
      :retrying="Boolean(selectedSubmission && retryingId === selectedSubmission.id)"
      :deleting="Boolean(selectedSubmission && deletingId === selectedSubmission.id)"
      @close="selectedSubmission = null"
      @update-status="(status) => selectedSubmission && updateStatus(selectedSubmission, status)"
      @retry="selectedSubmission && retry(selectedSubmission)"
      @delete="selectedSubmission && handleDelete(selectedSubmission)"
    />

    <ConfirmDialog
      :open="confirmDialog.dialog.open"
      :title="confirmDialog.dialog.title"
      :message="confirmDialog.dialog.message"
      :confirm-label="confirmDialog.dialog.confirmLabel"
      :cancel-label="confirmDialog.dialog.cancelLabel"
      :tone="confirmDialog.dialog.tone"
      :loading="Boolean(deletingId)"
      @confirm="confirmDialog.answer(true)"
      @cancel="confirmDialog.answer(false)"
    />
  </div>
</template>
