<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { AlertCircle, ChevronDown, ChevronLeft, MapPin, Search, X } from 'lucide-vue-next'

import { regionsApi, type RegionItem } from '@/features/service-areas/api/regions.api'

defineProps<{
  modelValue: string
  id?: string
  error?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const rootRef = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)
const isOpen = ref(false)
const queryText = ref('')
const debouncedQuery = ref('')
const selectedProvince = ref<RegionItem | null>(null)
let debounceTimer: ReturnType<typeof setTimeout> | undefined

watch(queryText, (val) => {
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    debouncedQuery.value = val.trim()
  }, 250)
})

const isSearching = computed(() => debouncedQuery.value.length >= 2)

const searchQuery = useQuery({
  queryKey: computed(() => ['talent', 'regions', 'regency-search', debouncedQuery.value]),
  queryFn: () => regionsApi.searchRegencies(debouncedQuery.value, { limit: 25 }),
  enabled: computed(() => isOpen.value && debouncedQuery.value.length >= 3),
  staleTime: 1000 * 60 * 30,
})

const provincesQuery = useQuery({
  queryKey: ['talent', 'regions', 'provinces'],
  queryFn: () => regionsApi.children(),
  enabled: computed(() => isOpen.value),
  staleTime: 1000 * 60 * 60,
})

const regenciesByProvinceQuery = useQuery({
  queryKey: computed(() => [
    'talent',
    'regions',
    'province-children',
    selectedProvince.value?.code,
  ]),
  queryFn: () => regionsApi.children(selectedProvince.value?.code),
  enabled: computed(() => isOpen.value && Boolean(selectedProvince.value?.code)),
  staleTime: 1000 * 60 * 60,
})

function formatRegencyChoice(item: RegionItem, fallbackProvince?: string | null): string {
  const province = item.province_name || fallbackProvince || ''
  return province ? `${item.name}, ${province}` : item.name
}

const filteredProvinces = computed(() => {
  const list = provincesQuery.data.value ?? []
  const q = queryText.value.trim().toLowerCase()
  if (!q) return list
  return list.filter((item) => item.name.toLowerCase().includes(q))
})

function openDropdown() {
  isOpen.value = true
  requestAnimationFrame(() => inputRef.value?.focus())
}

function closeDropdown() {
  isOpen.value = false
}

function selectRegency(item: RegionItem, provinceName?: string | null) {
  emit('update:modelValue', formatRegencyChoice(item, provinceName))
  queryText.value = ''
  debouncedQuery.value = ''
  selectedProvince.value = null
  isOpen.value = false
}

function clearSelection() {
  emit('update:modelValue', '')
  queryText.value = ''
  debouncedQuery.value = ''
  selectedProvince.value = null
  openDropdown()
}

function handleOutsideClick(event: MouseEvent) {
  const target = event.target
  if (!(target instanceof Node)) return
  if (rootRef.value?.contains(target)) return
  closeDropdown()
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && isOpen.value) {
    closeDropdown()
  }
}

onMounted(() => {
  document.addEventListener('click', handleOutsideClick)
  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  clearTimeout(debounceTimer)
  document.removeEventListener('click', handleOutsideClick)
  document.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div ref="rootRef" class="relative">
    <label
      :for="id || 'talent-city-trigger'"
      class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
    >
      Kota / Kabupaten Domisili <span class="text-red-600">*</span>
    </label>

    <div class="relative mt-1.5">
      <button
        :id="id || 'talent-city-trigger'"
        type="button"
        class="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 py-2.5 text-left text-sm outline-none transition-all focus-visible:border-[#0369A1] focus-visible:ring-4 focus-visible:ring-[#0369A1]/15 dark:bg-gray-900"
        :class="
          error
            ? 'border-red-500'
            : isOpen
              ? 'border-[#0369A1] ring-4 ring-[#0369A1]/15'
              : 'border-gray-300 hover:border-gray-400 dark:border-gray-700'
        "
        :aria-expanded="isOpen"
        :aria-invalid="error ? 'true' : undefined"
        aria-haspopup="listbox"
        @click="isOpen ? closeDropdown() : openDropdown()"
      >
        <span class="flex min-w-0 items-center gap-2.5">
          <MapPin
            class="size-4 shrink-0"
            :class="modelValue ? 'text-[#0369A1] dark:text-sky-400' : 'text-gray-400'"
            aria-hidden="true"
          />
          <span v-if="modelValue" class="truncate font-semibold text-gray-900 dark:text-white">
            {{ modelValue }}
          </span>
          <span v-else class="truncate text-gray-400">
            Cari atau pilih Kota / Kabupaten Indonesia...
          </span>
        </span>
        <span class="flex shrink-0 items-center gap-1.5">
          <span
            v-if="!modelValue"
            class="hidden rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-300 sm:inline"
          >
            Pilih
          </span>
          <span
            v-if="modelValue"
            role="button"
            tabindex="0"
            aria-label="Hapus pilihan kota"
            class="grid size-6 place-items-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800"
            @click.stop="clearSelection"
            @keydown.enter.stop.prevent="clearSelection"
          >
            <X class="size-3.5" aria-hidden="true" />
          </span>
          <ChevronDown
            class="size-4 text-gray-500 transition-transform"
            :class="isOpen ? 'rotate-180' : ''"
            aria-hidden="true"
          />
        </span>
      </button>
    </div>

    <!-- Combobox Dropdown Panel -->
    <div
      v-if="isOpen"
      class="absolute z-40 mt-2 w-full overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-950"
    >
      <div class="border-b border-gray-100 p-2.5 dark:border-gray-800">
        <div class="relative">
          <Search
            class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-400"
            aria-hidden="true"
          />
          <input
            ref="inputRef"
            v-model="queryText"
            type="search"
            autocomplete="off"
            placeholder="Ketik minimal 3 huruf, mis. Purbalingga, Bandung, Surabaya..."
            class="w-full rounded-xl border border-gray-200 bg-gray-50 py-2 pr-3 pl-9 text-sm text-gray-900 outline-none focus:border-[#0369A1] focus:bg-white dark:border-gray-700 dark:bg-gray-900 dark:text-white"
          />
        </div>
      </div>

      <div v-if="debouncedQuery.length >= 3" class="max-h-64 overflow-y-auto p-1.5">
        <p v-if="searchQuery.isFetching.value" class="px-3 py-4 text-center text-xs text-gray-500">
          Mencari kota/kabupaten "{{ debouncedQuery }}"...
        </p>
        <div
          v-else-if="searchQuery.isError.value"
          role="alert"
          class="px-3 py-4 text-center text-xs text-red-700 dark:text-red-300"
        >
          Gagal memuat data kota.
          <button type="button" class="ml-1 font-semibold underline" @click="searchQuery.refetch()">
            Coba lagi
          </button>
        </div>
        <p
          v-else-if="(searchQuery.data.value ?? []).length === 0"
          class="px-3 py-4 text-center text-xs text-gray-500"
        >
          Tidak ditemukan kota/kabupaten dengan kata "{{ debouncedQuery }}".
        </p>
        <ul v-else role="listbox" class="space-y-0.5">
          <li v-for="item in searchQuery.data.value" :key="item.code">
            <button
              type="button"
              role="option"
              class="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-sky-50 dark:hover:bg-sky-950/40"
              @click="selectRegency(item)"
            >
              <span class="font-semibold text-gray-900 dark:text-white">{{ item.name }}</span>
              <span
                v-if="item.province_name"
                class="shrink-0 text-xs text-gray-500 dark:text-gray-400"
              >
                {{ item.province_name }}
              </span>
            </button>
          </li>
        </ul>
      </div>

      <div v-else class="max-h-64 overflow-y-auto p-1.5">
        <template v-if="selectedProvince">
          <button
            type="button"
            class="mb-1.5 flex w-full items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2 text-xs font-bold text-[#0369A1] hover:bg-sky-100 dark:bg-sky-950/50 dark:text-sky-200"
            @click="selectedProvince = null"
          >
            <ChevronLeft class="size-3.5" aria-hidden="true" />
            <span>Kembali ke Daftar Provinsi ({{ selectedProvince.name }})</span>
          </button>

          <p
            v-if="regenciesByProvinceQuery.isPending.value"
            class="px-3 py-4 text-center text-xs text-gray-500"
          >
            Memuat kota/kabupaten di {{ selectedProvince.name }}...
          </p>
          <p
            v-else-if="regenciesByProvinceQuery.isError.value"
            role="alert"
            class="px-3 py-4 text-center text-xs text-red-700"
          >
            Gagal memuat daftar kota/kabupaten.
          </p>
          <ul v-else role="listbox" class="space-y-0.5">
            <li v-for="regency in regenciesByProvinceQuery.data.value ?? []" :key="regency.code">
              <button
                type="button"
                role="option"
                class="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-gray-800 hover:bg-sky-50 dark:text-gray-100 dark:hover:bg-sky-950/40"
                @click="selectRegency(regency, selectedProvince.name)"
              >
                <span class="font-medium">{{ regency.name }}</span>
                <span class="text-xs capitalize text-gray-500">{{ regency.regency_kind }}</span>
              </button>
            </li>
          </ul>
        </template>

        <template v-else>
          <p class="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500">
            {{
              isSearching
                ? 'Ketik 1 huruf lagi untuk cari kota, atau pilih provinsi:'
                : 'Pilih Provinsi (atau ketik nama kota di atas)'
            }}
          </p>
          <p
            v-if="provincesQuery.isPending.value"
            class="px-3 py-4 text-center text-xs text-gray-500"
          >
            Memuat daftar provinsi Indonesia...
          </p>
          <p
            v-else-if="provincesQuery.isError.value"
            role="alert"
            class="px-3 py-4 text-center text-xs text-red-700"
          >
            Daftar provinsi gagal dimuat.
          </p>
          <ul v-else role="listbox" class="space-y-0.5">
            <li v-for="prov in filteredProvinces" :key="prov.code">
              <button
                type="button"
                class="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm text-gray-800 hover:bg-sky-50 dark:text-gray-100 dark:hover:bg-sky-950/40"
                @click="selectedProvince = prov"
              >
                <span class="font-medium">{{ prov.name }}</span>
                <span class="text-xs font-semibold text-[#0369A1] dark:text-sky-400">
                  Lihat kota
                </span>
              </button>
            </li>
          </ul>
        </template>
      </div>
    </div>

    <p
      v-if="error"
      role="alert"
      class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300"
    >
      <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
      <span>{{ error }}</span>
    </p>
    <p v-else class="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
      Ketik nama kota atau telusuri dari 38 provinsi &amp; 514 kabupaten/kota Indonesia.
    </p>
  </div>
</template>
