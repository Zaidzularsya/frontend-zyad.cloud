<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { Copy, Download, Landmark, Search, SearchX, X } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import DataPagination from '@/components/ui/DataPagination.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import type { SettlementEntry } from '@/features/settlement/api/settlement.api'
import EntryDetailModal from '@/features/settlement/components/EntryDetailModal.vue'
import { useCopyText } from '@/features/settlement/composables/useCopyText'
import {
  emptyEntryFilters,
  formatDateWib,
  formatTimeWib,
  hasActiveFilters,
  recentMonths,
  shortReference,
  signedAmount,
  type EntryFilters,
} from '@/features/settlement/utils/ledger-view'
import { entryKindLabel } from '@/features/settlement/utils/settlement'

defineProps<{
  entries: SettlementEntry[]
  total: number
  loading: boolean
  failed?: boolean
  exporting?: boolean
  invoiceBase: string
}>()
defineEmits<{ (e: 'export'): void; (e: 'retry'): void }>()
const page = defineModel<number>('page', { required: true })
const perPage = defineModel<number>('perPage', { required: true })
const filters = defineModel<EntryFilters>('filters', { required: true })

const copy = useCopyText()
const selected = ref<SettlementEntry | null>(null)

const kindTone: Record<string, Tone> = {
  payment: 'info',
  settlement: 'success',
  adjustment: 'warning',
}

const kindOptions: { value: EntryFilters['kind']; label: string }[] = [
  { value: '', label: 'Semua' },
  { value: 'payment', label: 'Pembayaran' },
  { value: 'settlement', label: 'Setoran' },
  { value: 'adjustment', label: 'Penyesuaian' },
]
const monthOptions = recentMonths(12)

// Kata kunci dikirim setelah pengguna berhenti mengetik agar tidak memicu request per huruf.
const searchInput = ref(filters.value.search)
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(searchInput, (value) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    filters.value = { ...filters.value, search: value }
  }, 300)
})
watch(
  () => filters.value.search,
  (value) => {
    if (value !== searchInput.value) searchInput.value = value
  },
)
onBeforeUnmount(() => clearTimeout(searchTimer))

const filtered = computed(() => hasActiveFilters(filters.value))

function setKind(kind: EntryFilters['kind']) {
  filters.value = { ...filters.value, kind }
}

function setMonth(event: Event) {
  filters.value = { ...filters.value, month: (event.target as HTMLSelectElement).value }
}

function resetFilters() {
  clearTimeout(searchTimer)
  searchInput.value = ''
  filters.value = emptyEntryFilters()
}

function amountClass(e: SettlementEntry): string {
  return e.kind === 'payment' ? 'text-emerald-700 dark:text-emerald-400' : ''
}

function description(e: SettlementEntry): string {
  if (e.note) return e.note
  return e.kind === 'payment' ? 'Pembayaran invoice online' : '-'
}
</script>

<template>
  <section class="space-y-3" aria-labelledby="entries-heading">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id="entries-heading" class="text-sm font-semibold">Riwayat transaksi</h2>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          Pilih baris untuk melihat rincian pembayaran atau setoran.
        </p>
      </div>
      <BaseButton
        variant="outline"
        :disabled="exporting || total === 0"
        data-testid="export-csv"
        @click="$emit('export')"
      >
        <Download class="h-4 w-4" aria-hidden="true" />
        {{ exporting ? 'Menyiapkan CSV...' : 'Unduh CSV' }}
      </BaseButton>
    </div>

    <BaseCard class="!p-0">
      <div class="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
        <div class="relative w-full md:max-w-sm">
          <Search
            class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400"
            aria-hidden="true"
          />
          <input
            v-model="searchInput"
            type="search"
            data-testid="entry-search"
            aria-label="Cari referensi pembayaran atau catatan"
            placeholder="Cari referensi atau catatan"
            maxlength="100"
            class="h-11 w-full rounded-lg border border-gray-300 bg-white pr-10 pl-9 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100 dark:border-gray-700 dark:bg-gray-900 dark:focus:ring-brand-900"
          />
          <button
            v-if="searchInput"
            type="button"
            class="absolute top-1/2 right-1 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-gray-500 outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-gray-800"
            aria-label="Hapus kata kunci"
            @click="searchInput = ''"
          >
            <X class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Jenis transaksi"
            class="flex max-w-full overflow-x-auto rounded-lg bg-gray-100 p-1 dark:bg-gray-800"
          >
            <button
              v-for="o in kindOptions"
              :key="o.value || 'all'"
              type="button"
              :data-testid="`kind-${o.value || 'all'}`"
              :aria-pressed="filters.kind === o.value"
              class="min-h-9 shrink-0 rounded-md px-3 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              :class="
                filters.kind === o.value
                  ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white'
              "
              @click="setKind(o.value)"
            >
              {{ o.label }}
            </button>
          </div>
          <select
            :value="filters.month"
            data-testid="entry-month"
            aria-label="Bulan transaksi"
            class="h-11 rounded-lg border border-gray-300 bg-white px-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100 dark:border-gray-700 dark:bg-gray-900 dark:focus:ring-brand-900"
            @change="setMonth"
          >
            <option value="">Semua bulan</option>
            <option v-for="m in monthOptions" :key="m.value" :value="m.value">{{ m.label }}</option>
          </select>
        </div>
      </div>

      <div v-if="loading" class="p-12 text-center text-sm text-gray-500">Memuat data...</div>
      <div v-else-if="failed" role="alert" class="p-12 text-center text-sm">
        <p class="text-red-600 dark:text-red-400">Riwayat transaksi belum dapat dimuat.</p>
        <BaseButton variant="outline" class="mt-3" @click="$emit('retry')">Coba lagi</BaseButton>
      </div>
      <EmptyState
        v-else-if="entries.length === 0 && filtered"
        :icon="SearchX"
        title="Tidak ada transaksi yang cocok"
        description="Ubah kata kunci, jenis, atau bulan transaksi."
      >
        <template #actions>
          <BaseButton variant="outline" data-testid="reset-filters" @click="resetFilters"
            >Hapus filter</BaseButton
          >
        </template>
      </EmptyState>
      <EmptyState v-else-if="entries.length === 0" :icon="Landmark" title="Belum ada transaksi" />
      <template v-else>
        <div class="hidden overflow-x-auto sm:block">
          <table class="w-full text-left text-sm">
            <thead class="border-b bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-900">
              <tr>
                <th class="px-5 py-3">Tanggal</th>
                <th class="px-5 py-3">Jenis</th>
                <th class="px-5 py-3">Keterangan</th>
                <th class="px-5 py-3">Referensi</th>
                <th class="px-5 py-3 text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="e in entries"
                :key="e.id"
                data-testid="entry-row"
                class="cursor-pointer border-b last:border-0 hover:bg-gray-50 dark:hover:bg-gray-800/60"
                @click="selected = e"
              >
                <td class="px-5 py-3 whitespace-nowrap">
                  <!-- Tombol eksplisit agar rincian bisa dibuka dengan keyboard (baris tabel tidak fokus). -->
                  <button
                    type="button"
                    data-testid="entry-open"
                    class="rounded text-left font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-500"
                    :aria-label="`Rincian transaksi ${formatDateWib(e.occurred_at)}`"
                    @click.stop="selected = e"
                  >
                    {{ formatDateWib(e.occurred_at) }}
                  </button>
                  <span class="block text-xs text-gray-500 dark:text-gray-400">{{
                    formatTimeWib(e.occurred_at)
                  }}</span>
                </td>
                <td class="px-5 py-3">
                  <StatusBadge
                    :tone="kindTone[e.kind] ?? 'neutral'"
                    :label="entryKindLabel(e.kind)"
                  />
                  <span
                    v-if="e.kind === 'settlement' && e.payout_account"
                    data-testid="entry-payout-account"
                    class="mt-1 block text-xs text-gray-500 dark:text-gray-400"
                    >{{ e.payout_account.bank_name }}
                    {{ e.payout_account.account_number_masked }}</span
                  >
                </td>
                <td
                  class="max-w-xs truncate px-5 py-3"
                  :class="e.note ? '' : 'text-gray-500 dark:text-gray-400'"
                  :title="description(e)"
                >
                  {{ description(e) }}
                </td>
                <td class="px-5 py-3 whitespace-nowrap" @click.stop>
                  <span v-if="e.provider_reference" class="inline-flex items-center gap-1">
                    <RouterLink
                      v-if="e.invoice_id"
                      :to="`${invoiceBase}/invoices/${e.invoice_id}`"
                      class="font-mono text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                      :title="e.provider_reference"
                      >{{ shortReference(e.provider_reference) }}</RouterLink
                    >
                    <span v-else class="font-mono text-xs" :title="e.provider_reference">{{
                      shortReference(e.provider_reference)
                    }}</span>
                    <button
                      type="button"
                      class="flex h-9 w-9 items-center justify-center rounded-md text-gray-500 outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-gray-800"
                      aria-label="Salin referensi pembayaran"
                      @click="copy(e.provider_reference, 'Referensi pembayaran')"
                    >
                      <Copy class="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </span>
                  <RouterLink
                    v-else-if="e.invoice_id"
                    :to="`${invoiceBase}/invoices/${e.invoice_id}`"
                    class="font-medium text-brand-600 dark:text-brand-400"
                    >Lihat invoice</RouterLink
                  >
                  <span v-else class="text-gray-500">-</span>
                </td>
                <td
                  data-testid="entry-amount"
                  class="px-5 py-3 text-right font-medium whitespace-nowrap tabular-nums"
                  :class="amountClass(e)"
                >
                  {{ signedAmount(e) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <ul class="divide-y sm:hidden">
          <li v-for="e in entries" :key="e.id">
            <button
              type="button"
              class="w-full space-y-1 p-4 text-left text-sm outline-none focus-visible:bg-gray-50 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-inset dark:focus-visible:bg-gray-800"
              @click="selected = e"
            >
              <span class="flex items-center justify-between gap-2">
                <StatusBadge
                  :tone="kindTone[e.kind] ?? 'neutral'"
                  :label="entryKindLabel(e.kind)"
                />
                <span class="font-medium tabular-nums" :class="amountClass(e)">{{
                  signedAmount(e)
                }}</span>
              </span>
              <span class="block text-xs text-gray-500 dark:text-gray-400"
                >{{ formatDateWib(e.occurred_at) }}, {{ formatTimeWib(e.occurred_at) }}</span
              >
              <span
                v-if="e.kind === 'settlement' && e.payout_account"
                class="block text-xs text-gray-500 dark:text-gray-400"
              >
                {{ e.payout_account.bank_name }} {{ e.payout_account.account_number_masked }}
              </span>
              <span class="block break-words">{{ description(e) }}</span>
            </button>
          </li>
        </ul>
      </template>
      <div v-if="total > 0 && !failed" class="border-t p-3">
        <DataPagination
          v-model:page="page"
          v-model:per-page="perPage"
          :total="total"
          item-label="transaksi"
        />
      </div>
    </BaseCard>

    <EntryDetailModal
      :entry="selected"
      :invoice-base="invoiceBase"
      :kind-tone="kindTone"
      @close="selected = null"
    />
  </section>
</template>
