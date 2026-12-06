<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import PageHeader from '@/components/common/PageHeader.vue'
import { useToast } from '@/components/ui/toast'
import { formatRupiah } from '@/features/crm/quotations/utils/quotation-editor'
import { downloadBlob, parseBlobError } from '@/features/mikrotik/utils/preview'
import { settlementApi } from '@/features/settlement/api/settlement.api'
import {
  useBanksQuery,
  useOwnBalanceQuery,
  useOwnEntriesQuery,
  usePayoutAccountsQuery,
} from '@/features/settlement/api/settlement.queries'
import BalanceSummaryCard from '@/features/settlement/components/BalanceSummaryCard.vue'
import PayoutAccountSection from '@/features/settlement/components/PayoutAccountSection.vue'
import SettlementEntriesTable from '@/features/settlement/components/SettlementEntriesTable.vue'
import {
  emptyEntryFilters,
  formatDateWib,
  toFilterParams,
  type EntryFilters,
} from '@/features/settlement/utils/ledger-view'
import { settlementErrorMessage, todayWib } from '@/features/settlement/utils/settlement'
import { useAuthStore } from '@/stores/auth.store'

// Detail invoice tenant hidup di bawah /app/billing/invoices/:id.
const INVOICE_BASE = '/app/billing'

const auth = useAuthStore()
const toast = useToast()
const canManage = computed(() => auth.can('payout_account.manage'))

const balanceQuery = useOwnBalanceQuery()
const accountsQuery = usePayoutAccountsQuery()
const banksQuery = useBanksQuery()

const lastSettlement = computed(() => balanceQuery.data.value?.last_settlement ?? null)

const page = ref(1)
const perPage = ref(20)
const filters = ref<EntryFilters>(emptyEntryFilters())
// Filter atau ukuran halaman berubah: hasil lama tidak relevan, kembali ke halaman pertama.
watch([perPage, filters], () => {
  page.value = 1
})
const filterParams = computed(() => toFilterParams(filters.value))
const entriesQuery = useOwnEntriesQuery(
  computed(() => ({ page: page.value, per_page: perPage.value, ...filterParams.value })),
)
const entries = computed(() => entriesQuery.data.value?.data ?? [])
const total = computed(() => entriesQuery.data.value?.meta?.total ?? 0)
const entriesFailed = computed(() => entriesQuery.isError.value && !entriesQuery.data.value)

const exporting = ref(false)
async function exportCsv() {
  exporting.value = true
  try {
    const blob = await settlementApi.own.exportEntries(filterParams.value)
    downloadBlob(blob, `riwayat-saldo-${todayWib()}.csv`)
  } catch (error) {
    toast.error(settlementErrorMessage(await parseBlobError(error), 'Gagal mengunduh CSV.'))
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Saldo & rekening"
      description="Pantau saldo pembayaran online dan rekening tujuan pencairan dana."
    >
      <p
        v-if="lastSettlement"
        data-testid="last-settlement"
        class="rounded-lg border bg-white px-3 py-2 text-xs dark:border-gray-800 dark:bg-gray-900"
      >
        <span class="text-gray-600 dark:text-gray-400">Setoran terakhir:</span>
        <span class="font-semibold">
          {{ formatDateWib(lastSettlement.occurred_at) }} ({{
            formatRupiah(lastSettlement.amount)
          }})</span
        >
      </p>
    </PageHeader>

    <div class="grid items-start gap-4 lg:grid-cols-2">
      <BalanceSummaryCard
        :balance="balanceQuery.data.value"
        :failed="balanceQuery.isError.value && !balanceQuery.data.value"
      />
      <div v-if="accountsQuery.isPending.value" class="text-sm text-gray-500">Memuat data...</div>
      <div v-else-if="accountsQuery.isError.value" class="text-sm text-red-600" role="alert">
        Rekening pencairan belum dapat dimuat.
      </div>
      <PayoutAccountSection
        v-else
        :overview="accountsQuery.data.value"
        :can-manage="canManage"
        :banks="banksQuery.data.value ?? []"
      />
    </div>

    <SettlementEntriesTable
      v-model:page="page"
      v-model:per-page="perPage"
      v-model:filters="filters"
      :entries="entries"
      :total="total"
      :loading="entriesQuery.isPending.value"
      :failed="entriesFailed"
      :exporting="exporting"
      :invoice-base="INVOICE_BASE"
      @export="exportCsv"
      @retry="entriesQuery.refetch()"
    />
  </div>
</template>
