<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { FolderOpen } from 'lucide-vue-next'
import { formatDate } from '@/lib/utils'
import type { StorageListParams, StorageObject } from '../api/storage.api'
import { useFilesInfiniteQuery } from '../api/storage.queries'
import { CATEGORY_META, describeFile, type FileCategory } from '../utils/fileTypes'
import { formatBytes } from '../utils/formatBytes'
import FileTypeIcon from './FileTypeIcon.vue'

defineProps<{ selectedId: string | null; canUpload: boolean }>()
const emit = defineEmits<{
  select: [file: StorageObject]
  upload: []
  'files-loaded': [files: StorageObject[]]
}>()

const SORTS = [
  { value: 'created_at:desc', label: 'Terbaru' },
  { value: 'created_at:asc', label: 'Terlama' },
  { value: 'name:asc', label: 'Nama A-Z' },
  { value: 'name:desc', label: 'Nama Z-A' },
  { value: 'size:desc', label: 'Terbesar' },
  { value: 'size:asc', label: 'Terkecil' },
] as const

const searchInput = ref('')
const q = ref('')
const category = ref<FileCategory | ''>('')
const sort = ref<string>('created_at:desc')

let debounce: ReturnType<typeof setTimeout> | undefined
watch(searchInput, (value) => {
  clearTimeout(debounce)
  debounce = setTimeout(() => {
    q.value = value.trim()
  }, 300)
})

const params = computed<Omit<StorageListParams, 'page'>>(() => {
  const [sortKey, order] = sort.value.split(':') as [
    NonNullable<StorageListParams['sort']>,
    'asc' | 'desc',
  ]
  const p: Omit<StorageListParams, 'page'> = { sort: sortKey, order }
  if (q.value) p.q = q.value
  if (category.value) p.category = category.value
  return p
})

const query = useFilesInfiniteQuery(params)

const files = computed<StorageObject[]>(() => query.data.value?.pages.flatMap((p) => p.data) ?? [])
watch(files, (value) => emit('files-loaded', value), { immediate: true })

const isFiltered = computed(() => q.value !== '' || category.value !== '')
const showSkeleton = computed(() => query.isPending.value && !query.isError.value)
const isEmptyUnfiltered = computed(
  () =>
    !query.isPending.value && !query.isError.value && files.value.length === 0 && !isFiltered.value,
)
const showError = computed(() => query.isError.value && files.value.length === 0)

function resetFilters() {
  clearTimeout(debounce)
  searchInput.value = ''
  q.value = ''
  category.value = ''
}

function toggleCategory(key: FileCategory) {
  category.value = category.value === key ? '' : key
}

// Sentinel di dasar daftar memuat halaman berikutnya; jsdom tidak punya IntersectionObserver.
const scrollArea = ref<HTMLElement | null>(null)
const sentinel = ref<HTMLElement | null>(null)
let observer: IntersectionObserver | undefined
let sentinelVisible = false

function loadMoreIfVisible() {
  if (
    sentinelVisible &&
    query.hasNextPage.value &&
    !query.isFetchingNextPage.value &&
    !query.isError.value
  ) {
    void query.fetchNextPage()
  }
}

watch(sentinel, (el) => {
  observer?.disconnect()
  observer = undefined
  sentinelVisible = false
  if (!el || typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver(
    (entries) => {
      const last = entries.at(-1)
      if (last) sentinelVisible = last.isIntersecting
      loadMoreIfVisible()
    },
    { root: scrollArea.value },
  )
  observer.observe(el)
})

// IntersectionObserver hanya memanggil saat status berubah; bila sentinel tetap terlihat
// setelah halaman baru masuk, periksa ulang sendiri agar pemuatan tidak berhenti.
watch(files, () => {
  void nextTick(loadMoreIfVisible)
})

const showLoadMoreError = computed(() => query.isError.value && files.value.length > 0)
function retryLoadMore() {
  if (query.hasNextPage.value) void query.fetchNextPage()
  else void query.refetch()
}
onBeforeUnmount(() => {
  observer?.disconnect()
  clearTimeout(debounce)
})

const ownerOf = (f: StorageObject) => f.owner_name?.trim() || 'Tidak diketahui'
const categories = Object.entries(CATEGORY_META) as [FileCategory, { label: string }][]

const chipBase =
  'rounded-full border px-3 py-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600'
const chipOn = 'border-sky-600 bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200'
const chipOff =
  'border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800'
</script>

<template>
  <section
    class="flex h-full min-h-0 flex-col rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900"
    aria-label="Daftar file"
  >
    <div class="flex flex-col gap-3 border-b border-gray-200 p-4 dark:border-gray-800">
      <div class="flex flex-wrap items-center gap-2">
        <input
          v-model="searchInput"
          type="search"
          aria-label="Cari file"
          placeholder="Cari nama file"
          class="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
        />
        <select
          v-model="sort"
          aria-label="Urutkan"
          class="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
        >
          <option v-for="s in SORTS" :key="s.value" :value="s.value">{{ s.label }}</option>
        </select>
      </div>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Filter kategori">
        <button
          type="button"
          data-testid="category-all"
          :aria-pressed="category === ''"
          :class="[chipBase, category === '' ? chipOn : chipOff]"
          @click="category = ''"
        >
          Semua
        </button>
        <button
          v-for="[key, meta] in categories"
          :key="key"
          type="button"
          :data-testid="`category-${key}`"
          :aria-pressed="category === key"
          :class="[chipBase, category === key ? chipOn : chipOff]"
          @click="toggleCategory(key)"
        >
          {{ meta.label }}
        </button>
      </div>
    </div>

    <div
      v-if="!isEmptyUnfiltered"
      class="hidden grid-cols-[minmax(0,1fr)_140px_90px_150px] gap-3 border-b border-gray-200 px-4 py-2 text-xs font-medium text-gray-600 sm:grid dark:border-gray-800 dark:text-gray-400"
    >
      <span>Nama</span>
      <span>Pemilik</span>
      <span>Ukuran</span>
      <span>Diunggah</span>
    </div>

    <div class="relative min-h-0 flex-1">
      <div
        ref="scrollArea"
        data-testid="scroll-area"
        tabindex="0"
        aria-label="Daftar file, gulir untuk memuat lebih banyak"
        class="scroll-hidden h-full overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600"
      >
        <ul
          v-if="showSkeleton"
          class="divide-y divide-gray-100 dark:divide-gray-800"
          aria-busy="true"
        >
          <li v-for="n in 8" :key="n" class="flex items-center gap-3 px-4 py-3">
            <span
              class="h-8 w-8 animate-pulse rounded-lg bg-gray-200 motion-reduce:animate-none dark:bg-gray-800"
            />
            <span
              class="h-4 flex-1 animate-pulse rounded bg-gray-200 motion-reduce:animate-none dark:bg-gray-800"
            />
          </li>
        </ul>

        <div v-else-if="showError" class="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <p class="text-sm text-gray-700 dark:text-gray-300">Daftar file gagal dimuat.</p>
          <button
            type="button"
            class="rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            @click="query.refetch()"
          >
            Muat ulang
          </button>
        </div>

        <div
          v-else-if="files.length === 0 && isFiltered"
          class="flex flex-col items-center gap-3 px-6 py-16 text-center"
        >
          <p class="text-sm text-gray-700 dark:text-gray-300">Tidak ada file yang cocok</p>
          <button
            type="button"
            class="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
            @click="resetFilters"
          >
            Reset filter
          </button>
        </div>

        <div
          v-else-if="files.length === 0"
          class="flex flex-col items-center gap-3 px-6 py-16 text-center"
        >
          <FolderOpen class="size-10 text-gray-400 dark:text-gray-500" aria-hidden="true" />
          <p class="text-sm font-medium text-gray-900 dark:text-gray-100">Belum ada file</p>
          <p class="max-w-xs text-sm text-gray-600 dark:text-gray-400">
            Unggahan Anda dan lampiran dari modul lain akan muncul di sini.
          </p>
          <button
            v-if="canUpload"
            type="button"
            class="rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
            @click="emit('upload')"
          >
            Upload file pertama
          </button>
        </div>

        <ul v-else class="divide-y divide-gray-100 dark:divide-gray-800">
          <li v-for="f in files" :key="f.id">
            <button
              type="button"
              data-testid="file-row"
              :aria-current="selectedId === f.id ? 'true' : undefined"
              class="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600 sm:grid-cols-[auto_minmax(0,1fr)_140px_90px_150px] dark:hover:bg-gray-800/60"
              :class="selectedId === f.id ? 'bg-sky-50 dark:bg-sky-950/50' : ''"
              @click="emit('select', f)"
            >
              <FileTypeIcon :icon-key="describeFile(f.filename, f.mime_type).iconKey" :size="28" />
              <span class="min-w-0">
                <span class="block truncate text-sm font-medium text-gray-900 dark:text-gray-100">
                  {{ f.filename }}
                </span>
                <span class="block truncate text-xs text-gray-600 sm:hidden dark:text-gray-400">
                  {{ describeFile(f.filename, f.mime_type).typeLabel }} · {{ ownerOf(f) }} ·
                  {{ formatBytes(f.size_bytes) }}
                </span>
                <span class="hidden text-xs text-gray-600 sm:block dark:text-gray-400">
                  {{ describeFile(f.filename, f.mime_type).typeLabel }}
                </span>
              </span>
              <span class="hidden truncate text-sm text-gray-700 sm:block dark:text-gray-300">
                {{ ownerOf(f) }}
              </span>
              <span class="hidden text-sm text-gray-700 sm:block dark:text-gray-300">
                {{ formatBytes(f.size_bytes) }}
              </span>
              <span class="hidden text-sm text-gray-700 sm:block dark:text-gray-300">
                {{ formatDate(f.created_at) }}
              </span>
            </button>
          </li>
        </ul>

        <div
          v-if="showLoadMoreError"
          class="flex items-center justify-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-300"
          role="alert"
        >
          <span>Gagal memuat lagi</span>
          <button
            type="button"
            class="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
            @click="retryLoadMore"
          >
            Coba lagi
          </button>
        </div>
        <div ref="sentinel" class="h-px" aria-hidden="true" />
        <p
          v-if="query.isFetchingNextPage.value"
          class="px-4 py-3 text-center text-xs text-gray-600 dark:text-gray-400"
          role="status"
        >
          Memuat file berikutnya
        </p>
      </div>
      <div
        class="pointer-events-none absolute inset-x-0 bottom-0 h-8 rounded-b-2xl bg-gradient-to-t from-white to-transparent dark:from-gray-900"
        aria-hidden="true"
      />
    </div>
  </section>
</template>

<style scoped>
.scroll-hidden {
  scrollbar-width: none;
}
.scroll-hidden::-webkit-scrollbar {
  display: none;
}
</style>
