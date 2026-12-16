<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { Search } from 'lucide-vue-next'
import { useRoute, useRouter } from 'vue-router'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import DataPagination from '@/components/ui/DataPagination.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import {
  platformOrganizationsApi,
  type PlatformOrganizationSummary,
} from '@/features/platform/api/organizations.api'
import { formatDate } from '@/lib/utils'

const SEARCH_DEBOUNCE_MS = 300

const route = useRoute()
const router = useRouter()

function queryString(value: unknown): string {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw : ''
}

// `input` mengikuti ketikan; `search` (dipakai query API) menyusul setelah debounce.
const input = ref(queryString(route.query.search))
const search = ref(input.value)
const status = ref('')
const page = ref(1)
const perPage = ref(20)

let timer: ReturnType<typeof setTimeout> | undefined
// Nilai terakhir yang ditulis halaman ini ke URL; perubahan route bernilai sama diabaikan
// supaya ketikan yang masuk selama router.replace berjalan tidak tertimpa.
let lastPushed: string | null = null
let inputFromRoute = false

function applySearch(value: string) {
  search.value = value
  page.value = 1
}

watch(input, (value) => {
  if (inputFromRoute) {
    // Perubahan asal route sudah final: tanpa debounce, tanpa menulis balik ke URL.
    inputFromRoute = false
    return
  }
  clearTimeout(timer)
  timer = setTimeout(() => {
    applySearch(value)
    lastPushed = value
    // replace, bukan push: mengetik tidak boleh menumpuk riwayat browser.
    // Param query lain dipertahankan; hanya `search` yang diubah.
    const next = { ...route.query }
    if (value) next.search = value
    else delete next.search
    void router.replace({ query: next })
  }, SEARCH_DEBOUNCE_MS)
})

onBeforeUnmount(() => clearTimeout(timer))

// Navigasi dari command palette saat halaman sudah terbuka.
watch(
  () => queryString(route.query.search),
  (value) => {
    if (value === lastPushed) return
    if (value === search.value && value === input.value) return
    clearTimeout(timer)
    if (value !== input.value) inputFromRoute = true
    input.value = value
    applySearch(value)
  },
)

watch(status, () => {
  page.value = 1
})

const params = computed(() => ({
  page: page.value,
  per_page: perPage.value,
  search: search.value || undefined,
  status: status.value || undefined,
}))

const query = useQuery({
  queryKey: computed(() => ['platform-console', 'tenants', params.value]),
  queryFn: () => platformOrganizationsApi.list(params.value),
  placeholderData: keepPreviousData,
})

const rows = computed(() => query.data.value?.data ?? [])
const total = computed(() => query.data.value?.meta.total ?? 0)

const STATUS_OPTIONS = [
  { value: '', label: 'Semua status' },
  { value: 'active', label: 'Aktif' },
  { value: 'pending', label: 'Menunggu' },
  { value: 'provisioning', label: 'Disiapkan' },
  { value: 'suspended', label: 'Ditangguhkan' },
  { value: 'disabled', label: 'Nonaktif' },
  { value: 'archived', label: 'Diarsipkan' },
]

const STATUS_TONE: Record<string, Tone> = {
  active: 'success',
  pending: 'warning',
  provisioning: 'info',
  provisioning_failed: 'danger',
  suspended: 'warning',
  disabled: 'neutral',
  archived: 'neutral',
}

function statusLabel(value: string) {
  if (value === 'provisioning_failed') return 'Gagal disiapkan'
  return STATUS_OPTIONS.find((o) => o.value === value)?.label ?? value
}

function typeLabel(org: PlatformOrganizationSummary) {
  return org.type === 'platform' ? 'Org platform' : 'Tenant'
}

function createdLabel(org: PlatformOrganizationSummary) {
  return org.created_at ? formatDate(org.created_at) : '-'
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Tenant"
      description="Semua organisasi pelanggan yang terdaftar di Zyad Cloud."
    />

    <BaseCard class="!p-0">
      <div class="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <label class="relative block flex-1">
          <span class="sr-only">Cari tenant</span>
          <Search
            class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-400"
          />
          <input
            v-model="input"
            type="search"
            placeholder="Cari nama atau slug tenant"
            class="w-full rounded-lg border bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950"
          />
        </label>
        <label class="block">
          <span class="sr-only">Filter status</span>
          <select
            v-model="status"
            class="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 sm:w-auto dark:border-gray-700 dark:bg-gray-950"
          >
            <option v-for="o in STATUS_OPTIONS" :key="o.value" :value="o.value">
              {{ o.label }}
            </option>
          </select>
        </label>
      </div>

      <div
        v-if="query.isPending.value"
        class="px-5 py-10 text-center text-sm text-gray-500"
        role="status"
      >
        Memuat tenant...
      </div>

      <div v-else-if="query.isError.value" class="px-5 py-10 text-center" role="alert">
        <p class="text-sm text-gray-600 dark:text-gray-300">Daftar tenant belum bisa dimuat.</p>
        <BaseButton class="mt-3" variant="secondary" @click="query.refetch()">Coba lagi</BaseButton>
      </div>

      <EmptyState
        v-else-if="rows.length === 0"
        title="Belum ada tenant yang cocok dengan pencarian"
        description="Ubah kata kunci atau filter status Anda."
      />

      <template v-else>
        <div data-testid="tenants-table" class="hidden overflow-x-auto md:block">
          <table class="w-full text-left text-sm">
            <thead class="border-y bg-gray-50 text-xs text-gray-500 uppercase dark:bg-gray-900">
              <tr>
                <th class="px-5 py-3 font-medium">Nama</th>
                <th class="px-5 py-3 font-medium">Status</th>
                <th class="px-5 py-3 font-medium">Tipe</th>
                <th class="px-5 py-3 font-medium">Dibuat</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              <tr v-for="org in rows" :key="org.id">
                <td class="px-5 py-3">
                  <p class="font-medium text-gray-900 dark:text-white">{{ org.name }}</p>
                  <p class="text-xs text-gray-500">{{ org.slug }}</p>
                </td>
                <td class="px-5 py-3">
                  <StatusBadge
                    :tone="STATUS_TONE[org.status] ?? 'neutral'"
                    :label="statusLabel(org.status)"
                  />
                </td>
                <td class="px-5 py-3">{{ typeLabel(org) }}</td>
                <td class="px-5 py-3 tabular-nums">{{ createdLabel(org) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <ul data-testid="tenants-cards" class="divide-y border-t md:hidden">
          <li v-for="org in rows" :key="org.id" class="space-y-2 px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="truncate font-medium text-gray-900 dark:text-white">{{ org.name }}</p>
                <p class="truncate text-xs text-gray-500">{{ org.slug }}</p>
              </div>
              <StatusBadge
                :tone="STATUS_TONE[org.status] ?? 'neutral'"
                :label="statusLabel(org.status)"
              />
            </div>
            <p class="text-xs text-gray-500">{{ typeLabel(org) }} · {{ createdLabel(org) }}</p>
          </li>
        </ul>

        <DataPagination
          :page="page"
          :per-page="perPage"
          :total="total"
          item-label="tenant"
          @update:page="page = $event"
          @update:per-page="
            (v: number) => {
              perPage = v
              page = 1
            }
          "
        />
      </template>
    </BaseCard>
  </div>
</template>
