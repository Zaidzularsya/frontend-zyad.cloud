<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import PageHeader from '@/components/common/PageHeader.vue'
import {
  useBanksQuery,
  useOwnBalanceQuery,
  useOwnEntriesQuery,
  usePayoutAccountsQuery,
} from '@/features/settlement/api/settlement.queries'
import BalanceSummaryCard from '@/features/settlement/components/BalanceSummaryCard.vue'
import PayoutAccountSection from '@/features/settlement/components/PayoutAccountSection.vue'
import SettlementEntriesTable from '@/features/settlement/components/SettlementEntriesTable.vue'
import { useAuthStore } from '@/stores/auth.store'

// Detail invoice tenant hidup di bawah /app/billing/invoices/:id.
const INVOICE_BASE = '/app/billing'

const auth = useAuthStore()
const canManage = computed(() => auth.can('payout_account.manage'))

const balanceQuery = useOwnBalanceQuery()
const accountsQuery = usePayoutAccountsQuery()
const banksQuery = useBanksQuery()

const page = ref(1)
const perPage = ref(20)
watch(perPage, () => {
  page.value = 1
})
const entriesQuery = useOwnEntriesQuery(
  computed(() => ({ page: page.value, per_page: perPage.value })),
)
const entries = computed(() => entriesQuery.data.value?.data ?? [])
const total = computed(() => entriesQuery.data.value?.meta?.total ?? 0)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Saldo & rekening"
      description="Saldo pembayaran online dan rekening tujuan pencairan."
    />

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
      :entries="entries"
      :total="total"
      :loading="entriesQuery.isPending.value"
      :invoice-base="INVOICE_BASE"
    />
  </div>
</template>
