<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import {
  MIN_SEARCH_LENGTH,
  useRegionChildrenQuery,
  useRegionSearchQuery,
} from '@/features/service-areas/api/service-areas.queries'
import { regionLabel, type RegionItem } from '@/features/service-areas/api/regions.api'

const props = defineProps<{ excluded: string[] }>()
const emit = defineEmits<{ select: [region: RegionItem] }>()

const SEARCH_DEBOUNCE_MS = 300

const term = ref('')
const searchInput = ref<HTMLInputElement | null>(null)
// Picker dirender saat dibuka, jadi fokus langsung ke kolom pencarian.
onMounted(() => searchInput.value?.focus())
const debouncedTerm = ref('')
let timer: ReturnType<typeof setTimeout> | undefined

watch(term, (value) => {
  clearTimeout(timer)
  timer = setTimeout(() => (debouncedTerm.value = value.trim()), SEARCH_DEBOUNCE_MS)
})
onBeforeUnmount(() => clearTimeout(timer))

const searching = computed(() => term.value.trim().length >= MIN_SEARCH_LENGTH)
const search = useRegionSearchQuery(debouncedTerm)

// Telusur: tumpukan wilayah yang sedang dibuka (provinsi -> kab/kota); kosong = daftar provinsi.
const trail = ref<RegionItem[]>([])
const browseParent = computed(() => trail.value.at(-1)?.code ?? '')
const children = useRegionChildrenQuery(browseParent)

const excludedSet = computed(() => new Set(props.excluded))

const results = computed(() => search.data.value ?? [])
// Hasil sudah untuk teks yang sedang diketik (debounce selesai).
const settled = computed(() => debouncedTerm.value === term.value.trim())
const noMatch = computed(
  () => !search.isFetching.value && !search.isError.value && settled.value && !results.value.length,
)
// Galat diumumkan lewat role="alert"; region ini hanya untuk status biasa.
const searchStatus = computed(() => {
  if (!searching.value || search.isError.value) return ''
  if (search.isFetching.value) return 'Mencari…'
  if (noMatch.value) return `Tidak ada kecamatan yang cocok dengan "${term.value.trim()}".`
  if (settled.value) return `${results.value.length} kecamatan ditemukan.`
  return ''
})

function open(region: RegionItem) {
  trail.value = [...trail.value, region]
}
function goTo(index: number) {
  trail.value = trail.value.slice(0, index)
}
function pick(region: RegionItem) {
  if (!excludedSet.value.has(region.code)) emit('select', region)
}

const browseHint = computed(() => {
  const depth = trail.value.length
  if (depth === 0) return 'Pilih provinsi'
  if (depth === 1) return 'Pilih kabupaten/kota'
  return 'Pilih kecamatan'
})
</script>

<template>
  <div class="space-y-3">
    <div>
      <label for="region-search" class="mb-1 block text-sm font-medium">Cari kecamatan</label>
      <input
        id="region-search"
        ref="searchInput"
        v-model="term"
        name="region_search"
        type="search"
        autocomplete="off"
        placeholder="Ketik minimal 3 huruf, mis. Cikarang"
        class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100 dark:border-gray-700 dark:bg-gray-900"
      />
    </div>

    <!-- Selalu dirender (sr-only, di luar alur layout) agar perubahan status diumumkan. -->
    <p class="sr-only" aria-live="polite">{{ searchStatus }}</p>

    <template v-if="searching">
      <p v-if="search.isFetching.value" class="text-sm text-gray-500">Mencari…</p>
      <p v-else-if="search.isError.value" class="text-sm text-red-600" role="alert">
        Pencarian gagal. Coba lagi sebentar lagi.
      </p>
      <p v-else-if="noMatch" class="text-sm text-gray-500">
        Tidak ada kecamatan yang cocok dengan "{{ term.trim() }}".
      </p>
      <ul v-else class="max-h-64 divide-y overflow-y-auto rounded-lg border">
        <li v-for="region in results" :key="region.code">
          <button
            type="button"
            :data-testid="`pick-region-${region.code}`"
            :disabled="excludedSet.has(region.code)"
            class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-gray-800"
            @click="pick(region)"
          >
            <span>{{ regionLabel(region) }}</span>
            <span v-if="excludedSet.has(region.code)" class="shrink-0 text-xs text-gray-500">
              Sudah dipilih
            </span>
          </button>
        </li>
      </ul>
    </template>

    <template v-else>
      <nav aria-label="Telusur wilayah" class="flex flex-wrap items-center gap-1 text-sm">
        <button type="button" class="text-brand-600 hover:underline" @click="goTo(0)">
          Semua provinsi
        </button>
        <template v-for="(item, index) in trail" :key="item.code">
          <span aria-hidden="true" class="text-gray-400">/</span>
          <button
            type="button"
            class="text-brand-600 hover:underline"
            :aria-current="index === trail.length - 1 ? 'location' : undefined"
            @click="goTo(index + 1)"
          >
            {{ item.name }}
          </button>
        </template>
      </nav>
      <p class="text-xs text-gray-500">{{ browseHint }}</p>
      <p v-if="children.isPending.value" class="text-sm text-gray-500">Memuat…</p>
      <p v-else-if="children.isError.value" class="text-sm text-red-600" role="alert">
        Daftar wilayah gagal dimuat.
      </p>
      <ul v-else class="max-h-64 divide-y overflow-y-auto rounded-lg border">
        <li v-for="region in children.data.value ?? []" :key="region.code">
          <button
            v-if="region.level === 'district'"
            type="button"
            :data-testid="`pick-region-${region.code}`"
            :disabled="excludedSet.has(region.code)"
            class="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-gray-800"
            @click="pick(region)"
          >
            <span>{{ region.name }}</span>
            <span v-if="excludedSet.has(region.code)" class="shrink-0 text-xs text-gray-500">
              Sudah dipilih
            </span>
          </button>
          <button
            v-else
            type="button"
            :data-testid="`browse-region-${region.code}`"
            class="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-800"
            @click="open(region)"
          >
            {{ region.name }}
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>
