<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-vue-next'

import PermissionGate from '@/components/common/PermissionGate.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { useToast } from '@/components/ui/toast'
import FeatureFormModal from '@/features/platform-features/components/FeatureFormModal.vue'
import FeatureRowCard from '@/features/platform-features/components/FeatureRowCard.vue'
import ModuleIllustration from '@/features/platform-features/components/ModuleIllustration.vue'
import { getModuleMeta, type ModuleMeta } from '@/features/platform-features/config/module-catalog'
import {
  type CreatePlatformFeaturePayload,
  type PlatformFeature,
  type PlatformFeatureListParams,
  type UpdatePlatformFeaturePayload,
} from '@/features/platform-features/api/platform-features.api'
import {
  useCreatePlatformFeatureMutation,
  usePlatformFeaturesQuery,
  useUpdatePlatformFeatureMutation,
} from '@/features/platform-features/api/platform-features.queries'

type BooleanFilter = '' | 'true' | 'false'
type ViewMode = 'modules' | 'all'

interface ModuleGroup {
  key: string
  meta: ModuleMeta
  features: PlatformFeature[]
  activeCount: number
  inactiveCount: number
  offerableCount: number
}

const STATUS_OPTIONS: Array<{ value: BooleanFilter; label: string }> = [
  { value: '', label: 'Semua' },
  { value: 'true', label: 'Aktif' },
  { value: 'false', label: 'Nonaktif' },
]

const toast = useToast()

const viewMode = ref<ViewMode>('modules')
const selectedModule = ref('')
const searchInput = ref('')
const featureFilters = reactive({
  page: 1,
  per_page: 100,
  search: '',
  is_active: '' as BooleanFilter,
})

let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(searchInput, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    featureFilters.search = value.trim()
    featureFilters.page = 1
  }, 250)
})
onBeforeUnmount(() => clearTimeout(searchTimer))

watch(
  () => featureFilters.is_active,
  () => {
    featureFilters.page = 1
  },
)

const featureListParams = computed<PlatformFeatureListParams>(() => ({
  page: featureFilters.page,
  per_page: featureFilters.per_page,
  search: featureFilters.search || undefined,
  is_active: featureFilters.is_active === '' ? undefined : featureFilters.is_active === 'true',
}))

const featuresQuery = usePlatformFeaturesQuery(featureListParams)
const createFeatureMutation = useCreatePlatformFeatureMutation()
const updateFeatureMutation = useUpdatePlatformFeatureMutation()

const features = computed(() => featuresQuery.data.value?.data ?? [])
const totalPages = computed(() => featuresQuery.data.value?.meta?.total_pages ?? 1)
const totalCount = computed(() => featuresQuery.data.value?.meta?.total ?? features.value.length)

const moduleGroups = computed<ModuleGroup[]>(() => {
  const byKey = new Map<string, PlatformFeature[]>()
  for (const feature of features.value) {
    const key = feature.module || 'lainnya'
    const list = byKey.get(key)
    if (list) list.push(feature)
    else byKey.set(key, [feature])
  }
  return [...byKey.entries()]
    .map(([key, rows]) => {
      const activeCount = rows.filter((f) => f.is_active).length
      return {
        key,
        meta: getModuleMeta(key),
        features: rows,
        activeCount,
        inactiveCount: rows.length - activeCount,
        offerableCount: rows.filter((f) => f.tenant_offerable).length,
      }
    })
    .sort((a, b) => {
      // Modul yang punya fitur aktif tampil lebih dulu; lalu urut abjad nama modul.
      if (a.activeCount > 0 !== b.activeCount > 0) return a.activeCount > 0 ? -1 : 1
      return a.meta.title.localeCompare(b.meta.title, 'id')
    })
})

const selectedModuleMeta = computed(() =>
  selectedModule.value ? getModuleMeta(selectedModule.value) : null,
)
const selectedModuleFeatures = computed(() =>
  selectedModule.value
    ? features.value.filter((f) => f.module === selectedModule.value)
    : features.value,
)
const selectedModuleStats = computed(() => {
  const rows = selectedModuleFeatures.value
  const active = rows.filter((f) => f.is_active).length
  return {
    total: rows.length,
    active,
    inactive: rows.length - active,
    offerable: rows.filter((f) => f.tenant_offerable).length,
  }
})

const summary = computed(() => {
  const active = features.value.filter((f) => f.is_active).length
  const inactive = features.value.length - active
  const offerable = features.value.filter((f) => f.tenant_offerable).length
  return {
    modules: moduleGroups.value.length,
    active,
    inactive,
    offerable,
  }
})

const showModuleGrid = computed(
  () => viewMode.value === 'modules' && !selectedModule.value && !featureFilters.search,
)

const hasActiveFilter = computed(() =>
  Boolean(searchInput.value.trim() || featureFilters.is_active),
)

function openModule(moduleKey: string) {
  selectedModule.value = moduleKey
  viewMode.value = 'modules'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function backToModules() {
  selectedModule.value = ''
  viewMode.value = 'modules'
}

function setViewMode(mode: ViewMode) {
  viewMode.value = mode
  if (mode === 'all') selectedModule.value = ''
}

function resetFilters() {
  searchInput.value = ''
  featureFilters.search = ''
  featureFilters.is_active = ''
  featureFilters.page = 1
}

const featureFormOpen = ref(false)
const featureFormMode = ref<'create' | 'edit'>('create')
const featureFormError = ref('')
const featureBeingEdited = ref<PlatformFeature | null>(null)
const togglingId = ref<string | null>(null)

function openCreateFeatureModal() {
  featureFormMode.value = 'create'
  featureBeingEdited.value = null
  featureFormError.value = ''
  featureFormOpen.value = true
}

function openEditFeatureModal(feature: PlatformFeature) {
  featureFormMode.value = 'edit'
  featureBeingEdited.value = feature
  featureFormError.value = ''
  featureFormOpen.value = true
}

async function submitCreateFeature(payload: CreatePlatformFeaturePayload) {
  try {
    await createFeatureMutation.mutateAsync(payload)
    toast.success(`Fitur "${payload.name}" ditambahkan.`)
    featureFormOpen.value = false
  } catch (error) {
    featureFormError.value = extractError(error)
  }
}

async function submitUpdateFeature(payload: UpdatePlatformFeaturePayload) {
  if (!featureBeingEdited.value) return
  try {
    await updateFeatureMutation.mutateAsync({ id: featureBeingEdited.value.id, payload })
    toast.success('Perubahan fitur disimpan.')
    featureFormOpen.value = false
  } catch (error) {
    featureFormError.value = extractError(error)
  }
}

async function toggleFeature(feature: PlatformFeature) {
  const nextActive = !feature.is_active
  togglingId.value = feature.id
  try {
    await updateFeatureMutation.mutateAsync({
      id: feature.id,
      payload: { is_active: nextActive },
    })
    toast.success(`Fitur "${feature.name}" ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}.`, {
      label: 'Urungkan',
      run: () => void revertToggle(feature.id, feature.name, !nextActive),
    })
  } catch (error) {
    toast.error(extractError(error))
  } finally {
    togglingId.value = null
  }
}

async function revertToggle(id: string, name: string, active: boolean) {
  try {
    await updateFeatureMutation.mutateAsync({ id, payload: { is_active: active } })
    toast.success(`Status "${name}" dikembalikan.`)
  } catch (error) {
    toast.error(extractError(error))
  }
}

function extractError(error: unknown) {
  if (typeof error === 'object' && error && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response
    return response?.data?.message ?? 'Permintaan gagal diproses.'
  }
  if (error instanceof Error) return error.message
  return 'Permintaan gagal diproses.'
}
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-6">
    <!-- Header utama (saat di halaman daftar modul / semua fitur) -->
    <header v-if="!selectedModule" class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-gray-950 dark:text-gray-50">
          Fitur Platform
        </h1>
        <p class="mt-1 text-gray-600 dark:text-gray-400">
          Pilih modul untuk melihat detail peran modul, daftar fitur, dan batas kuotanya.
        </p>
        <div
          v-if="!featuresQuery.isLoading.value && !featuresQuery.isError.value && features.length"
          class="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium"
        >
          <span
            class="inline-flex items-center rounded-full bg-gray-200/80 px-2.5 py-1 text-gray-800 dark:bg-gray-800 dark:text-gray-200"
          >
            {{ summary.modules }} modul
          </span>
          <span
            class="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
          >
            <span class="size-1.5 rounded-full bg-teal-500" aria-hidden="true" />
            {{ summary.active }} aktif
          </span>
          <span
            v-if="summary.inactive"
            class="inline-flex items-center gap-1.5 rounded-full bg-gray-200/80 px-2.5 py-1 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            <span class="size-1.5 rounded-full bg-gray-400" aria-hidden="true" />
            {{ summary.inactive }} nonaktif
          </span>
          <span
            v-if="summary.offerable"
            class="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-1 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
          >
            {{ summary.offerable }} boleh ditawarkan tenant
          </span>
        </div>
      </div>

      <div class="flex flex-wrap gap-2.5">
        <BaseButton
          variant="outline"
          class="min-h-11"
          :disabled="featuresQuery.isFetching.value"
          @click="featuresQuery.refetch()"
        >
          <RefreshCw
            class="size-4"
            :class="{ 'animate-spin': featuresQuery.isFetching.value }"
            aria-hidden="true"
          />
          Muat ulang
        </BaseButton>
        <PermissionGate permission="platform.product.feature.manage">
          <BaseButton data-test="add-feature" class="min-h-11" @click="openCreateFeatureModal">
            <Plus class="size-4" aria-hidden="true" />
            Tambah fitur
          </BaseButton>
        </PermissionGate>
      </div>
    </header>

    <!-- Header Detail Modul (saat satu modul sedang dibuka) -->
    <section v-else-if="selectedModuleMeta" class="space-y-4">
      <button
        type="button"
        data-test="back-to-modules"
        class="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-brand-500 underline underline-offset-4 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:text-brand-200"
        @click="backToModules"
      >
        <ArrowLeft class="size-4 shrink-0" aria-hidden="true" />
        Kembali ke semua modul
      </button>

      <div
        class="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-gray-900"
      >
        <div
          class="h-1.5 w-full"
          style="background: linear-gradient(100deg, #0ea5e9 0%, #2dd4bf 100%)"
          aria-hidden="true"
        />
        <div class="flex flex-wrap items-start justify-between gap-5 p-5 sm:p-6">
          <div class="flex min-w-0 flex-1 items-start gap-4">
            <ModuleIllustration
              :kind="selectedModuleMeta.illustration"
              :accent="selectedModuleMeta.accent"
              size="lg"
            />
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2.5">
                <h1 class="text-2xl font-bold tracking-tight text-gray-950 dark:text-gray-50">
                  {{ selectedModuleMeta.title }}
                </h1>
                <code
                  class="rounded-md bg-gray-100 px-2 py-0.5 font-mono text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                >
                  {{ selectedModuleMeta.key }}
                </code>
              </div>
              <p class="mt-2 max-w-prose text-sm leading-relaxed text-gray-600 dark:text-gray-300">
                {{ selectedModuleMeta.description }}
              </p>
              <div class="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium">
                <span
                  class="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300"
                >
                  <span class="size-1.5 rounded-full bg-teal-500" aria-hidden="true" />
                  {{ selectedModuleStats.active }} aktif
                </span>
                <span
                  v-if="selectedModuleStats.inactive"
                  class="inline-flex items-center gap-1.5 rounded-full bg-gray-200/80 px-2.5 py-1 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                >
                  <span class="size-1.5 rounded-full bg-gray-400" aria-hidden="true" />
                  {{ selectedModuleStats.inactive }} nonaktif
                </span>
                <span
                  v-if="selectedModuleStats.offerable"
                  class="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-1 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
                >
                  {{ selectedModuleStats.offerable }} boleh ditawarkan tenant
                </span>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap gap-2.5">
            <BaseButton
              variant="outline"
              class="min-h-11"
              :disabled="featuresQuery.isFetching.value"
              @click="featuresQuery.refetch()"
            >
              <RefreshCw
                class="size-4"
                :class="{ 'animate-spin': featuresQuery.isFetching.value }"
                aria-hidden="true"
              />
              Muat ulang
            </BaseButton>
            <PermissionGate permission="platform.product.feature.manage">
              <BaseButton data-test="add-feature" class="min-h-11" @click="openCreateFeatureModal">
                <Plus class="size-4" aria-hidden="true" />
                Tambah fitur
              </BaseButton>
            </PermissionGate>
          </div>
        </div>
      </div>
    </section>

    <!-- Bar pencarian, status, dan pengalih tampilan -->
    <section
      aria-label="Filter fitur"
      class="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200/90 bg-white p-4 shadow-xs dark:border-gray-800 dark:bg-gray-900"
    >
      <label class="relative min-w-56 flex-1">
        <span class="sr-only">Cari fitur</span>
        <Search
          class="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gray-500 dark:text-gray-400"
          aria-hidden="true"
        />
        <input
          v-model="searchInput"
          type="search"
          :placeholder="
            selectedModuleMeta
              ? `Cari fitur di modul ${selectedModuleMeta.title}...`
              : 'Cari feature key, nama fitur, atau modul...'
          "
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
          :key="option.label"
          type="button"
          :aria-pressed="featureFilters.is_active === option.value"
          class="min-h-9 rounded-lg px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-brand-500"
          :class="
            featureFilters.is_active === option.value
              ? 'bg-white font-semibold text-brand-600 shadow-xs dark:bg-gray-800 dark:text-brand-300'
              : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
          "
          @click="featureFilters.is_active = option.value"
        >
          {{ option.label }}
        </button>
      </div>

      <div
        v-if="!selectedModule"
        class="inline-flex rounded-xl border border-gray-300 bg-gray-50 p-1 dark:border-gray-700 dark:bg-gray-950"
        role="group"
        aria-label="Tampilan daftar"
      >
        <button
          type="button"
          data-test="view-modules"
          :aria-pressed="viewMode === 'modules'"
          class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-brand-500"
          :class="
            viewMode === 'modules'
              ? 'bg-white font-semibold text-brand-600 shadow-xs dark:bg-gray-800 dark:text-brand-300'
              : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
          "
          @click="setViewMode('modules')"
        >
          <LayoutGrid class="size-4" aria-hidden="true" />
          Per modul
        </button>
        <button
          type="button"
          data-test="view-all"
          :aria-pressed="viewMode === 'all'"
          class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-brand-500"
          :class="
            viewMode === 'all'
              ? 'bg-white font-semibold text-brand-600 shadow-xs dark:bg-gray-800 dark:text-brand-300'
              : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100'
          "
          @click="setViewMode('all')"
        >
          <List class="size-4" aria-hidden="true" />
          Semua fitur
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
    </section>

    <!-- State loading -->
    <div
      v-if="featuresQuery.isLoading.value"
      class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      role="status"
    >
      <div
        v-for="index in 6"
        :key="index"
        class="h-48 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
      />
    </div>

    <!-- State error -->
    <div
      v-else-if="featuresQuery.isError.value"
      class="rounded-2xl border border-red-200 bg-white p-8 dark:border-red-900/60 dark:bg-gray-900"
      role="alert"
    >
      <h2 class="text-lg font-semibold text-red-800 dark:text-red-300">
        Daftar fitur gagal dimuat
      </h2>
      <p class="mt-1 mb-4 max-w-prose text-sm text-gray-600 dark:text-gray-400">
        Server tidak menjawab. Fitur yang sudah terdaftar tidak berubah.
      </p>
      <BaseButton variant="outline" class="min-h-11" @click="featuresQuery.refetch()">
        Muat ulang
      </BaseButton>
    </div>

    <!-- Tampilan Grid Kartu per Modul -->
    <template v-else-if="showModuleGrid">
      <div
        v-if="moduleGroups.length"
        class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        data-test="module-grid"
      >
        <button
          v-for="group in moduleGroups"
          :key="group.key"
          type="button"
          :data-test="`module-card-${group.key}`"
          class="group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
          :class="
            group.activeCount > 0
              ? 'border-gray-200/90 bg-white shadow-xs hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:border-gray-800 dark:bg-gray-900 dark:hover:border-brand-700'
              : 'border-dashed border-gray-300 bg-white/75 hover:border-gray-400 dark:border-gray-700 dark:bg-gray-900/60'
          "
          @click="openModule(group.key)"
        >
          <div
            v-if="group.activeCount > 0"
            class="absolute inset-x-0 top-0 h-1 opacity-0 transition-opacity group-hover:opacity-100"
            style="background: linear-gradient(100deg, #0ea5e9 0%, #2dd4bf 100%)"
            aria-hidden="true"
          />

          <div>
            <div class="flex items-start justify-between gap-3">
              <ModuleIllustration :kind="group.meta.illustration" :accent="group.meta.accent" />
              <span
                class="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold tabular-nums text-gray-700 dark:bg-gray-800 dark:text-gray-300"
              >
                {{ group.features.length }} fitur
              </span>
            </div>

            <div class="mt-4">
              <div class="flex flex-wrap items-center gap-2">
                <h2
                  class="text-lg font-bold tracking-tight text-gray-950 transition-colors group-hover:text-brand-600 dark:text-gray-50 dark:group-hover:text-brand-300"
                >
                  {{ group.meta.title }}
                </h2>
                <code
                  class="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[11px] text-gray-600 dark:bg-gray-800 dark:text-gray-400"
                >
                  {{ group.key }}
                </code>
              </div>
              <p
                class="mt-1.5 line-clamp-2 text-sm leading-relaxed text-gray-600 dark:text-gray-400"
              >
                {{ group.meta.summary }}
              </p>
            </div>

            <div class="mt-4 flex flex-wrap gap-1.5">
              <span
                v-for="item in group.features.slice(0, 3)"
                :key="item.id"
                class="rounded-lg bg-gray-100/90 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300"
              >
                {{ item.name }}
              </span>
              <span
                v-if="group.features.length > 3"
                class="rounded-lg bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
              >
                +{{ group.features.length - 3 }} lainnya
              </span>
            </div>
          </div>

          <div
            class="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3.5 dark:border-gray-800"
          >
            <div class="flex flex-wrap items-center gap-1.5 text-xs font-medium">
              <span
                v-if="group.activeCount > 0"
                class="inline-flex items-center gap-1.5 text-teal-800 dark:text-teal-300"
              >
                <span class="size-1.5 rounded-full bg-teal-500" aria-hidden="true" />
                {{ group.activeCount }} aktif
              </span>
              <span
                v-else
                class="inline-flex items-center gap-1.5 text-gray-600 dark:text-gray-400"
              >
                <span class="size-1.5 rounded-full bg-gray-400" aria-hidden="true" />
                Semua nonaktif
              </span>
              <span
                v-if="group.offerableCount > 0"
                class="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
              >
                Tenant
              </span>
            </div>

            <span
              class="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 group-hover:translate-x-0.5 transition-transform dark:text-brand-300"
            >
              Lihat fitur
              <ArrowRight class="size-3.5" aria-hidden="true" />
            </span>
          </div>
        </button>
      </div>

      <div
        v-else
        class="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-10 text-center dark:border-gray-700 dark:bg-gray-900"
      >
        <p class="font-semibold text-gray-900 dark:text-gray-100">Tidak ada modul yang cocok</p>
        <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Coba ubah filter status untuk melihat modul lainnya.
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
    </template>

    <!-- Tampilan Daftar Fitur (Detail Modul, Semua Fitur, atau Hasil Pencarian) -->
    <template v-else-if="selectedModuleFeatures.length">
      <p
        v-if="!selectedModule && featureFilters.search"
        class="text-sm text-gray-600 dark:text-gray-400"
      >
        Ditemukan
        <b class="font-semibold text-gray-900 dark:text-gray-100">{{
          selectedModuleFeatures.length
        }}</b>
        fitur untuk pencarian "{{ featureFilters.search }}".
      </p>

      <ul class="space-y-3" data-test="feature-list">
        <FeatureRowCard
          v-for="feature in selectedModuleFeatures"
          :key="feature.id"
          :feature="feature"
          :toggling="togglingId === feature.id"
          :show-module="!selectedModule"
          @edit="openEditFeatureModal"
          @toggle="toggleFeature"
          @open-module="openModule"
        />
      </ul>

      <div
        v-if="!selectedModule && totalPages > 1"
        class="flex flex-wrap items-center justify-between gap-3 pt-2 text-sm"
      >
        <span class="text-gray-600 dark:text-gray-400">
          Menampilkan {{ features.length }} dari {{ totalCount }} fitur · Halaman
          {{ featureFilters.page }} dari {{ totalPages }}
        </span>
        <div class="flex gap-2">
          <BaseButton
            variant="outline"
            class="min-h-11"
            :disabled="featureFilters.page <= 1"
            @click="featureFilters.page--"
          >
            Sebelumnya
          </BaseButton>
          <BaseButton
            variant="outline"
            class="min-h-11"
            :disabled="featureFilters.page >= totalPages"
            @click="featureFilters.page++"
          >
            Berikutnya
          </BaseButton>
        </div>
      </div>
    </template>

    <!-- Empty state -->
    <div
      v-else
      class="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-10 text-center dark:border-gray-700 dark:bg-gray-900"
    >
      <p class="font-semibold text-gray-900 dark:text-gray-100">Tidak ada fitur yang cocok</p>
      <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
        {{
          hasActiveFilter
            ? 'Coba ubah kata kunci pencarian atau pilih status lain.'
            : 'Belum ada fitur yang terdaftar di sini.'
        }}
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

    <FeatureFormModal
      :is-open="featureFormOpen"
      :mode="featureFormMode"
      :feature-to-edit="featureBeingEdited"
      :default-module="selectedModule || undefined"
      :is-submitting="
        createFeatureMutation.isPending.value || updateFeatureMutation.isPending.value
      "
      :server-error="featureFormError"
      @close="featureFormOpen = false"
      @create="submitCreateFeature"
      @update="submitUpdateFeature"
    />
  </div>
</template>
