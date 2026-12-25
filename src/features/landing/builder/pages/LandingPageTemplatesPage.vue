<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  Archive,
  Copy,
  ExternalLink,
  Eye,
  LayoutGrid,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Table2,
  X,
} from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useToast } from '@/components/ui/toast'
import { pageTemplatesApi } from '@/features/landing/shared/api/page-templates.api'
import { PAGE_TEMPLATE_CATEGORIES } from '@/features/landing/shared/page-template-categories'
import type {
  PageTemplateAdminSummary,
  PageTemplateCategory,
  PageTemplateStatus,
} from '@/features/landing/shared/types/page-template.types'
import { useLandingChromeStore } from '@/stores/landingChrome'
import { useLandingPricingStore } from '@/stores/landingPricing'
import { useTenantStore } from '@/stores/tenant.store'
import { usePageSelection } from '../composables/usePageSelection'
import { createRenderQueue } from '../templates/gallery-logic'
import { buildTemplatePreviewChrome, toChromePlans } from '../templates/preview-chrome'
import SaveAsTemplateDialog from '../templates/SaveAsTemplateDialog.vue'
import {
  isPlatformLocked,
  rowActions,
  type TemplateRowAction,
} from '../templates/template-admin-logic'
import TemplateCard from '../templates/TemplateCard.vue'
import TemplatePreviewPane from '../templates/TemplatePreviewPane.vue'

withDefaults(defineProps<{ title?: string; description?: string }>(), {
  title: 'Galeri Template',
  description: 'Kelola template halaman yang tampil di galeri editor semua organisasi.',
})

type ViewMode = 'gallery' | 'table'

const STATUS_LABEL: Record<PageTemplateStatus, string> = {
  draft: 'Draft',
  published: 'Terbit',
  archived: 'Arsip',
}

const STATUS_OPTIONS: Array<{ value: PageTemplateStatus | 'all'; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'published', label: 'Terbit' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Arsip' },
]

const ACTION_LABEL: Record<TemplateRowAction, string> = {
  preview: 'Preview',
  publish: 'Terbitkan',
  unpublish: 'Kembalikan ke draft',
  archive: 'Arsipkan',
  restore: 'Pulihkan',
  edit: 'Edit',
  'open-source': 'Buka halaman sumber',
  'copy-to-page': 'Salin ke halaman untuk diedit',
}

const router = useRouter()
const toast = useToast()
const { selectedPageId, loadPages } = usePageSelection()
const chromeStore = useLandingChromeStore()
const pricingStore = useLandingPricingStore()
const tenantStore = useTenantStore()

const items = ref<PageTemplateAdminSummary[]>([])
const loading = ref(false)
const loadError = ref('')
const searchQuery = ref('')
const statusFilter = ref<PageTemplateStatus | 'all'>('all')
const categoryFilter = ref<PageTemplateCategory | 'all'>('all')
const viewMode = ref<ViewMode>('gallery')

const previewing = ref<PageTemplateAdminSummary | null>(null)
const archiving = ref<PageTemplateAdminSummary | null>(null)
const editing = ref<PageTemplateAdminSummary | null>(null)
const editLocked = ref(false)
const busyId = ref<string | null>(null)

const queue = createRenderQueue(4)

const chrome = computed(() =>
  buildTemplatePreviewChrome({
    isPlatform: tenantStore.isPlatformOrganization,
    brand: {
      name: chromeStore.canvasBranding.companyName,
      logoUrl: chromeStore.canvasBranding.logoUrl,
    },
    nav: chromeStore.canvasNav,
    footerNav: chromeStore.canvasFooterNav,
    plans: toChromePlans(pricingStore.canvasPlans),
  }),
)

const summary = computed(() => {
  const published = items.value.filter((t) => t.status === 'published').length
  const draft = items.value.filter((t) => t.status === 'draft').length
  const archived = items.value.filter((t) => t.status === 'archived').length
  const platformOnly = items.value.filter((t) => t.platform_only).length
  return { published, draft, archived, platformOnly }
})

const categoryChips = computed(() => {
  const counts = new Map<string, number>()
  for (const item of items.value) {
    if (statusFilter.value !== 'all' && item.status !== statusFilter.value) continue
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1)
  }
  return PAGE_TEMPLATE_CATEGORIES.filter((c) => counts.has(c.code)).map((c) => ({
    ...c,
    count: counts.get(c.code) ?? 0,
  }))
})

const rows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return items.value
    .filter((t) => {
      if (statusFilter.value !== 'all' && t.status !== statusFilter.value) return false
      if (categoryFilter.value !== 'all' && t.category !== categoryFilter.value) return false
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        categoryLabel(t.category).toLowerCase().includes(q)
      )
    })
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
})

const hasActiveFilter = computed(
  () =>
    Boolean(searchQuery.value.trim()) ||
    statusFilter.value !== 'all' ||
    categoryFilter.value !== 'all',
)

function resetFilters() {
  searchQuery.value = ''
  statusFilter.value = 'all'
  categoryFilter.value = 'all'
}

function categoryLabel(code: string): string {
  return PAGE_TEMPLATE_CATEGORIES.find((c) => c.code === code)?.label ?? code
}

function formatDate(iso: string): string {
  return iso ? new Date(iso).toLocaleDateString('id-ID', { dateStyle: 'medium' }) : ''
}

function statusPillClass(status: PageTemplateStatus): string {
  switch (status) {
    case 'published':
      return 'bg-teal-50 text-teal-800 dark:bg-teal-950/85 dark:text-teal-300'
    case 'archived':
      return 'bg-amber-50 text-amber-900 dark:bg-amber-950/85 dark:text-amber-200'
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-800/95 dark:text-gray-200'
  }
}

function statusDotClass(status: PageTemplateStatus): string {
  switch (status) {
    case 'published':
      return 'bg-teal-500'
    case 'archived':
      return 'bg-amber-500'
    default:
      return 'bg-gray-400'
  }
}

function messageOf(error: unknown, fallback: string): string {
  return (
    (error as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback
  )
}

async function reload() {
  loading.value = true
  loadError.value = ''
  try {
    items.value = await pageTemplatesApi.listAll()
  } catch (error) {
    loadError.value = messageOf(error, 'Galeri template belum dapat dimuat.')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void chromeStore.load()
  void pricingStore.load()
  void reload()
})

async function changeStatus(t: PageTemplateAdminSummary, status: PageTemplateStatus, done: string) {
  busyId.value = t.id
  try {
    await pageTemplatesApi.update(t.id, { status })
    toast.success(done)
    await reload()
  } catch (error) {
    toast.error(messageOf(error, 'Gagal mengubah template.'))
  } finally {
    busyId.value = null
  }
}

async function openInEditor(pageId: string) {
  // Daftar halaman di-cache modul; muat ulang agar halaman baru hasil salinan ikut ada.
  await loadPages()
  selectedPageId.value = pageId
  await router.push({ name: 'platform-landing-pages-content' })
}

async function copyToPage(t: PageTemplateAdminSummary) {
  busyId.value = t.id
  try {
    const { page_id } = await pageTemplatesApi.copyToPage(t.id)
    toast.success(`Template "${t.name}" disalin ke halaman baru.`)
    await openInEditor(page_id)
  } catch (error) {
    toast.error(messageOf(error, 'Gagal menyalin template ke halaman.'))
  } finally {
    busyId.value = null
  }
}

async function startEdit(t: PageTemplateAdminSummary) {
  editLocked.value = t.platform_only
  try {
    // Kunci platform_only ditentukan dari isi template, jadi detail dibaca dulu.
    editLocked.value = isPlatformLocked((await pageTemplatesApi.get(t.id)).html)
  } catch {
    // Server tetap menegakkan kunci; dialog hanya tidak menandainya.
  }
  editing.value = t
}

async function submitEdit(values: {
  name: string
  category: PageTemplateCategory
  description: string
  sort_order: number
  platform_only: boolean
}) {
  const target = editing.value
  if (!target) return
  await pageTemplatesApi.update(target.id, {
    name: values.name,
    category: values.category,
    description: values.description,
    sort_order: values.sort_order,
    platform_only: values.platform_only,
  })
  toast.success(`Template "${values.name}" diperbarui.`)
  await reload()
}

function confirmArchive() {
  const t = archiving.value
  archiving.value = null
  if (t) void changeStatus(t, 'archived', `Template "${t.name}" diarsipkan.`)
}

function runAction(action: TemplateRowAction, t: PageTemplateAdminSummary) {
  switch (action) {
    case 'preview':
      previewing.value = t
      break
    case 'publish':
      void changeStatus(t, 'published', `Template "${t.name}" diterbitkan.`)
      break
    case 'unpublish':
      void changeStatus(t, 'draft', `Template "${t.name}" dikembalikan ke draft.`)
      break
    case 'restore':
      // Kembali ke draft (bukan terbit) supaya admin sempat me-review sebelum terlihat tenant.
      void changeStatus(t, 'draft', `Template "${t.name}" dipulihkan sebagai draft.`)
      break
    case 'archive':
      archiving.value = t
      break
    case 'edit':
      void startEdit(t)
      break
    case 'open-source':
      if (t.source_page_id) void openInEditor(t.source_page_id)
      break
    case 'copy-to-page':
      void copyToPage(t)
      break
  }
}

function lifecycleAction(t: PageTemplateAdminSummary): TemplateRowAction | null {
  if (t.status === 'draft') return 'publish'
  if (t.status === 'published') return 'unpublish'
  if (t.status === 'archived') return 'restore'
  return null
}

function editorAction(t: PageTemplateAdminSummary): 'open-source' | 'copy-to-page' {
  return t.source_page_id ? 'open-source' : 'copy-to-page'
}
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-gray-950 dark:text-gray-50">
          {{ title }}
        </h1>
        <p class="mt-1 text-gray-600 dark:text-gray-400">{{ description }}</p>
        <div
          v-if="!loading && !loadError && items.length"
          class="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium"
        >
          <span
            class="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
          >
            <span class="size-1.5 rounded-full bg-teal-500" aria-hidden="true" />
            {{ summary.published }} terbit
          </span>
          <span
            v-if="summary.draft"
            class="inline-flex items-center gap-1.5 rounded-full bg-gray-200/80 px-2.5 py-1 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            <span class="size-1.5 rounded-full bg-gray-400" aria-hidden="true" />
            {{ summary.draft }} draft
          </span>
          <span
            v-if="summary.archived"
            class="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200"
          >
            <span class="size-1.5 rounded-full bg-amber-500" aria-hidden="true" />
            {{ summary.archived }} arsip
          </span>
          <span
            v-if="summary.platformOnly"
            class="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-1 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
          >
            {{ summary.platformOnly }} khusus platform
          </span>
        </div>
      </div>

      <BaseButton variant="outline" class="min-h-11" :disabled="loading" @click="reload">
        <RefreshCw class="size-4" :class="{ 'animate-spin': loading }" aria-hidden="true" />
        Muat ulang
      </BaseButton>
    </header>

    <section
      aria-label="Filter galeri template"
      class="space-y-3.5 rounded-2xl border border-gray-200/90 bg-white p-4 shadow-xs sm:p-5 dark:border-gray-800 dark:bg-gray-900"
    >
      <div class="flex flex-wrap items-center gap-3">
        <label class="relative min-w-56 flex-1">
          <span class="sr-only">Cari template</span>
          <Search
            class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gray-500 dark:text-gray-400"
            aria-hidden="true"
          />
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Cari nama, deskripsi, atau kategori template..."
            class="min-h-11 w-full rounded-xl border border-gray-500 bg-white py-2 pr-3 pl-10 text-sm outline-none transition-colors placeholder:text-gray-500 focus:border-brand-500 focus-visible:ring-3 focus-visible:ring-brand-500/60 dark:border-gray-500 dark:bg-gray-950 dark:placeholder:text-gray-400 dark:focus:border-brand-400"
          />
        </label>

        <div
          class="inline-flex rounded-xl border border-gray-300 bg-gray-50 p-1 dark:border-gray-700 dark:bg-gray-950"
          role="group"
          aria-label="Filter status"
        >
          <button
            v-for="option in STATUS_OPTIONS"
            :key="option.value"
            type="button"
            :data-status-filter="option.value"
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

        <div
          class="inline-flex rounded-xl border border-gray-300 bg-gray-50 p-1 dark:border-gray-700 dark:bg-gray-950"
          role="group"
          aria-label="Tampilan galeri"
        >
          <button
            type="button"
            data-test="view-gallery"
            :aria-pressed="viewMode === 'gallery'"
            class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-brand-500"
            :class="
              viewMode === 'gallery'
                ? 'bg-white font-semibold text-brand-600 shadow-xs dark:bg-gray-800 dark:text-brand-300'
                : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
            "
            @click="viewMode = 'gallery'"
          >
            <LayoutGrid class="size-4" aria-hidden="true" />
            Galeri
          </button>
          <button
            type="button"
            data-test="view-table"
            :aria-pressed="viewMode === 'table'"
            class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-brand-500"
            :class="
              viewMode === 'table'
                ? 'bg-white font-semibold text-brand-600 shadow-xs dark:bg-gray-800 dark:text-brand-300'
                : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
            "
            @click="viewMode = 'table'"
          >
            <Table2 class="size-4" aria-hidden="true" />
            Tabel
          </button>
        </div>

        <button
          v-if="hasActiveFilter"
          type="button"
          class="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-brand-500 underline underline-offset-4 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:bg-brand-950/60"
          @click="resetFilters"
        >
          <X class="size-4" aria-hidden="true" />
          Reset
        </button>
      </div>

      <div
        v-if="categoryChips.length > 1"
        class="flex flex-wrap items-center gap-1.5 border-t border-gray-100 pt-3 dark:border-gray-800"
        role="group"
        aria-label="Filter kategori"
      >
        <button
          type="button"
          :aria-pressed="categoryFilter === 'all'"
          class="min-h-9 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-500"
          :class="
            categoryFilter === 'all'
              ? 'bg-brand-500 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700'
          "
          @click="categoryFilter = 'all'"
        >
          Semua kategori
        </button>
        <button
          v-for="chip in categoryChips"
          :key="chip.code"
          type="button"
          :aria-pressed="categoryFilter === chip.code"
          class="min-h-9 rounded-full px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-500"
          :class="
            categoryFilter === chip.code
              ? 'bg-brand-500 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700'
          "
          @click="categoryFilter = chip.code"
        >
          {{ chip.label }}
          <span class="ml-1 opacity-75">({{ chip.count }})</span>
        </button>
      </div>
    </section>

    <div
      v-if="loadError"
      class="rounded-2xl border border-red-200 bg-white p-6 dark:border-red-900/60 dark:bg-gray-900"
      role="alert"
    >
      <p class="font-semibold text-red-800 dark:text-red-300">{{ loadError }}</p>
      <BaseButton variant="outline" class="mt-3 min-h-11" @click="reload">Muat ulang</BaseButton>
    </div>

    <div
      v-else-if="loading && items.length === 0"
      class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
      role="status"
    >
      <div
        v-for="index in 6"
        :key="index"
        class="h-80 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
      />
    </div>

    <div
      v-else-if="rows.length === 0"
      class="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center dark:border-gray-700 dark:bg-gray-900"
    >
      <p class="font-semibold text-gray-900 dark:text-gray-100">
        Belum ada template yang cocok dengan filter.
      </p>
      <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
        Coba ubah status, kategori, atau kata kunci pencarian.
      </p>
      <BaseButton
        v-if="hasActiveFilter"
        variant="outline"
        class="mt-4 min-h-11"
        @click="resetFilters"
      >
        Reset filter
      </BaseButton>
    </div>

    <!-- Tampilan Galeri Visual (default) -->
    <div
      v-else-if="viewMode === 'gallery'"
      class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
      data-test="template-gallery"
    >
      <article
        v-for="t in rows"
        :key="t.id"
        :data-template-id="t.id"
        class="group/card flex flex-col overflow-hidden rounded-2xl border transition-all"
        :class="
          t.status === 'archived'
            ? 'border-dashed border-gray-300 bg-white/80 dark:border-gray-700 dark:bg-gray-900/70'
            : 'border-gray-200/90 bg-white shadow-xs hover:border-brand-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-brand-700'
        "
      >
        <!-- Bar status & penanda di atas thumbnail (tidak menutupi isi preview) -->
        <div
          class="flex items-center justify-between gap-2 border-b border-gray-200/80 bg-gray-50/80 px-3.5 py-2 dark:border-gray-800 dark:bg-gray-950/60"
        >
          <span
            class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            :class="statusPillClass(t.status)"
          >
            <span
              class="size-1.5 rounded-full"
              :class="statusDotClass(t.status)"
              aria-hidden="true"
            />
            {{ STATUS_LABEL[t.status] }}
          </span>

          <div class="flex items-center gap-1.5">
            <span
              v-if="t.platform_only"
              class="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-950/80 dark:text-brand-300"
            >
              Khusus platform
            </span>
            <span class="font-mono text-[11px] tabular-nums text-gray-500 dark:text-gray-400">
              #{{ t.sort_order }}
            </span>
          </div>
        </div>

        <!-- Area thumbnail live preview -->
        <div class="relative overflow-hidden border-b border-gray-200/80 dark:border-gray-800">
          <TemplateCard
            frameless
            :template="t"
            :chrome="chrome"
            :queue="queue"
            :load-detail="pageTemplatesApi.get"
            @open="previewing = t"
          />

          <div
            class="pointer-events-none absolute inset-x-0 bottom-0 flex justify-end bg-gradient-to-t from-gray-950/55 via-gray-950/15 to-transparent p-3 opacity-0 transition-opacity group-hover/card:opacity-100"
          >
            <span
              class="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-gray-900 shadow-sm"
            >
              <Eye class="size-3.5" aria-hidden="true" />
              Lihat preview
            </span>
          </div>
        </div>

        <!-- Informasi template -->
        <div class="flex flex-1 flex-col p-4 sm:p-5">
          <div class="flex flex-wrap items-center gap-1.5 text-xs">
            <span
              class="rounded-lg bg-gray-100 px-2 py-0.5 font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-200"
            >
              {{ categoryLabel(t.category) }}
            </span>
            <span
              class="rounded-lg bg-gray-100 px-2 py-0.5 font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300"
            >
              {{ t.source === 'seed' ? 'Bawaan' : 'Admin'
              }}<template v-if="t.seed_modified"> · diedit</template>
            </span>
          </div>

          <h2 class="mt-2.5 text-base font-bold tracking-tight text-gray-950 dark:text-gray-50">
            {{ t.name }}
          </h2>
          <p
            class="mt-1 line-clamp-2 flex-1 text-sm leading-relaxed text-gray-600 dark:text-gray-400"
          >
            {{ t.description || 'Belum ada deskripsi template.' }}
          </p>
          <p class="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Diperbarui {{ formatDate(t.updated_at) }}
          </p>
        </div>

        <!-- Aksi terstruktur -->
        <div
          class="space-y-2 border-t border-gray-100 bg-gray-50/60 p-3.5 sm:px-5 dark:border-gray-800 dark:bg-gray-950/40"
        >
          <div class="flex flex-wrap items-center gap-2">
            <BaseButton
              variant="outline"
              class="min-h-11 flex-1 px-3"
              data-action="preview"
              @click="runAction('preview', t)"
            >
              <Eye class="size-4" aria-hidden="true" />
              {{ ACTION_LABEL.preview }}
            </BaseButton>
            <BaseButton
              variant="outline"
              class="min-h-11 flex-1 px-3"
              data-action="edit"
              @click="runAction('edit', t)"
            >
              <Pencil class="size-4" aria-hidden="true" />
              {{ ACTION_LABEL.edit }}
            </BaseButton>
            <BaseButton
              v-if="lifecycleAction(t) === 'publish'"
              class="min-h-11 w-full px-3 sm:w-auto sm:flex-1"
              data-action="publish"
              :disabled="busyId === t.id"
              @click="runAction('publish', t)"
            >
              {{ ACTION_LABEL.publish }}
            </BaseButton>
            <BaseButton
              v-else-if="lifecycleAction(t) === 'restore'"
              variant="outline"
              class="min-h-11 w-full px-3 sm:w-auto sm:flex-1"
              data-action="restore"
              :disabled="busyId === t.id"
              @click="runAction('restore', t)"
            >
              <RotateCcw class="size-4" aria-hidden="true" />
              {{ ACTION_LABEL.restore }}
            </BaseButton>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-0.5 text-xs">
            <button
              type="button"
              :data-action="editorAction(t)"
              :disabled="busyId === t.id"
              class="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 font-semibold text-brand-600 underline underline-offset-4 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-50 dark:text-brand-300 dark:hover:text-brand-200"
              @click="runAction(editorAction(t), t)"
            >
              <ExternalLink v-if="t.source_page_id" class="size-3.5" aria-hidden="true" />
              <Copy v-else class="size-3.5" aria-hidden="true" />
              {{ ACTION_LABEL[editorAction(t)] }}
            </button>

            <div class="flex items-center gap-2">
              <button
                v-if="t.status === 'published'"
                type="button"
                data-action="unpublish"
                :disabled="busyId === t.id"
                class="inline-flex min-h-11 items-center rounded-lg px-1.5 font-semibold text-gray-700 underline underline-offset-4 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-50 dark:text-gray-300 dark:hover:text-gray-100"
                @click="runAction('unpublish', t)"
              >
                {{ ACTION_LABEL.unpublish }}
              </button>
              <button
                v-if="t.status !== 'archived'"
                type="button"
                data-action="archive"
                :disabled="busyId === t.id"
                class="inline-flex min-h-11 items-center gap-1 rounded-lg px-1.5 font-semibold text-red-700 underline underline-offset-4 hover:text-red-800 focus-visible:outline-2 focus-visible:outline-red-600 disabled:opacity-50 dark:text-red-300 dark:hover:text-red-200"
                @click="runAction('archive', t)"
              >
                <Archive class="size-3.5" aria-hidden="true" />
                {{ ACTION_LABEL.archive }}
              </button>
            </div>
          </div>
        </div>
      </article>
    </div>

    <!-- Tampilan Tabel (opsional untuk scanning cepat) -->
    <div
      v-else
      class="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-gray-900"
      data-test="template-table"
    >
      <table class="w-full min-w-[960px] text-left text-sm">
        <thead
          class="border-b border-gray-200 bg-gray-50/80 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:border-gray-800 dark:bg-gray-950/60 dark:text-gray-400"
        >
          <tr>
            <th class="p-3.5">Thumbnail</th>
            <th class="p-3.5">Template</th>
            <th class="p-3.5">Kategori</th>
            <th class="p-3.5">Status</th>
            <th class="p-3.5">Sumber</th>
            <th class="p-3.5">Urutan</th>
            <th class="p-3.5">Diperbarui</th>
            <th class="p-3.5">Aksi</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="t in rows"
            :key="t.id"
            class="border-b border-gray-100 align-top transition-colors last:border-0 hover:bg-gray-50/60 dark:border-gray-800 dark:hover:bg-gray-800/30"
            :data-template-id="t.id"
          >
            <td class="p-3.5">
              <TemplateCard
                compact
                :template="t"
                :chrome="chrome"
                :queue="queue"
                :load-detail="pageTemplatesApi.get"
                @open="previewing = t"
              />
            </td>
            <td class="max-w-xs p-3.5">
              <p class="font-semibold text-gray-950 dark:text-gray-50">{{ t.name }}</p>
              <p class="mt-0.5 line-clamp-2 text-xs text-gray-600 dark:text-gray-400">
                {{ t.description }}
              </p>
              <span
                v-if="t.platform_only"
                class="mt-1.5 inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
              >
                Khusus platform
              </span>
            </td>
            <td class="p-3.5 text-gray-700 dark:text-gray-300">{{ categoryLabel(t.category) }}</td>
            <td class="p-3.5">
              <span
                class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap"
                :class="statusPillClass(t.status)"
              >
                <span
                  class="size-1.5 rounded-full"
                  :class="statusDotClass(t.status)"
                  aria-hidden="true"
                />
                {{ STATUS_LABEL[t.status] }}
              </span>
            </td>
            <td class="p-3.5 text-gray-700 dark:text-gray-300">
              {{ t.source === 'seed' ? 'Bawaan' : 'Admin' }}
              <span v-if="t.seed_modified" class="ml-1 text-xs text-gray-500 dark:text-gray-400">
                diedit
              </span>
            </td>
            <td class="p-3.5 tabular-nums text-gray-700 dark:text-gray-300">{{ t.sort_order }}</td>
            <td class="p-3.5 text-gray-700 dark:text-gray-300">{{ formatDate(t.updated_at) }}</td>
            <td class="p-3.5">
              <div class="flex flex-wrap gap-1.5">
                <button
                  v-for="action in rowActions(t)"
                  :key="action"
                  type="button"
                  class="min-h-9 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-500"
                  :class="
                    action === 'archive'
                      ? 'border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/60'
                      : action === 'publish'
                        ? 'border-brand-500 bg-brand-500 text-white hover:bg-brand-600'
                        : 'border-gray-400 text-gray-800 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-800'
                  "
                  :data-action="action"
                  @click="runAction(action, t)"
                >
                  {{ ACTION_LABEL[action] }}
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <BaseModal
      :open="!!previewing"
      :title="previewing?.name ?? 'Preview'"
      width-class="max-w-[1200px]"
      @close="previewing = null"
    >
      <TemplatePreviewPane
        v-if="previewing"
        :template="previewing"
        action-label=""
        @back="previewing = null"
      />
    </BaseModal>

    <SaveAsTemplateDialog
      v-if="editing"
      :open="!!editing"
      mode="edit"
      :initial="{
        name: editing.name,
        description: editing.description,
        category: editing.category,
        sort_order: editing.sort_order,
        platform_only: editing.platform_only || editLocked,
        locked: editLocked,
      }"
      :submit="submitEdit"
      @close="editing = null"
    />

    <ConfirmDialog
      :open="!!archiving"
      title="Arsipkan template?"
      :message="`Template &quot;${archiving?.name ?? ''}&quot; akan hilang dari galeri semua organisasi. Anda bisa memulihkannya sebagai draft.`"
      confirm-label="Arsipkan"
      tone="danger"
      @confirm="confirmArchive"
      @cancel="archiving = null"
    />
  </div>
</template>
