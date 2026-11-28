<script setup lang="ts">
import { Landmark } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'

import BaseCard from '@/components/ui/BaseCard.vue'
import DataPagination from '@/components/ui/DataPagination.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import { formatRupiah } from '@/features/crm/quotations/utils/quotation-editor'
import type { SettlementEntry } from '@/features/settlement/api/settlement.api'
import { entryKindLabel } from '@/features/settlement/utils/settlement'

defineProps<{
  entries: SettlementEntry[]
  total: number
  loading: boolean
  invoiceBase: string
}>()
const page = defineModel<number>('page', { required: true })
const perPage = defineModel<number>('perPage', { required: true })

const kindTone: Record<string, Tone> = {
  payment: 'info',
  settlement: 'success',
  adjustment: 'warning',
}

function signedAmount(e: SettlementEntry): string {
  if (e.kind === 'payment') return `+${formatRupiah(e.amount)}`
  if (e.kind === 'settlement') return `−${formatRupiah(e.amount)}`
  return formatRupiah(e.amount)
}

function amountClass(e: SettlementEntry): string {
  if (e.kind === 'payment') return 'text-emerald-600 dark:text-emerald-400'
  return ''
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(
    new Date(value),
  )
}
</script>

<template>
  <section class="space-y-3" aria-labelledby="entries-heading">
    <h2 id="entries-heading" class="text-sm font-semibold">Riwayat transaksi</h2>
    <BaseCard class="!p-0">
      <div v-if="loading" class="p-12 text-center text-sm text-gray-500">Memuat data...</div>
      <EmptyState v-else-if="entries.length === 0" :icon="Landmark" title="Belum ada transaksi" />
      <template v-else>
        <div class="hidden overflow-x-auto sm:block">
          <table class="w-full text-left text-sm">
            <thead class="border-b bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-900">
              <tr>
                <th class="px-5 py-3">Tanggal</th>
                <th class="px-5 py-3">Jenis</th>
                <th class="px-5 py-3 text-right">Jumlah</th>
                <th class="px-5 py-3">Catatan</th>
                <th class="px-5 py-3">Invoice</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="e in entries" :key="e.id" class="border-b last:border-0">
                <td class="px-5 py-3">{{ formatDate(e.occurred_at) }}</td>
                <td class="px-5 py-3">
                  <StatusBadge
                    :tone="kindTone[e.kind] ?? 'neutral'"
                    :label="entryKindLabel(e.kind)"
                  />
                  <span
                    v-if="e.kind === 'settlement' && e.payout_account"
                    data-testid="entry-payout-account"
                    class="mt-1 block text-xs text-gray-500"
                    >{{ e.payout_account.bank_name }}
                    {{ e.payout_account.account_number_masked }}</span
                  >
                </td>
                <td
                  data-testid="entry-amount"
                  class="px-5 py-3 text-right font-medium tabular-nums"
                  :class="amountClass(e)"
                >
                  {{ signedAmount(e) }}
                </td>
                <td class="max-w-xs truncate px-5 py-3" :title="e.note">{{ e.note || '-' }}</td>
                <td class="px-5 py-3">
                  <RouterLink
                    v-if="e.invoice_id"
                    :to="`${invoiceBase}/invoices/${e.invoice_id}`"
                    class="font-medium text-brand-600"
                    >{{ e.provider_reference || 'Lihat invoice' }}</RouterLink
                  >
                  <span v-else>-</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <ul class="divide-y sm:hidden">
          <li v-for="e in entries" :key="e.id" class="space-y-1 p-4 text-sm">
            <div class="flex items-center justify-between gap-2">
              <StatusBadge :tone="kindTone[e.kind] ?? 'neutral'" :label="entryKindLabel(e.kind)" />
              <span class="font-medium tabular-nums" :class="amountClass(e)">{{
                signedAmount(e)
              }}</span>
            </div>
            <p class="text-xs text-gray-500">{{ formatDate(e.occurred_at) }}</p>
            <p v-if="e.kind === 'settlement' && e.payout_account" class="text-xs text-gray-500">
              {{ e.payout_account.bank_name }} {{ e.payout_account.account_number_masked }}
            </p>
            <p v-if="e.note" class="break-words">{{ e.note }}</p>
            <RouterLink
              v-if="e.invoice_id"
              :to="`${invoiceBase}/invoices/${e.invoice_id}`"
              class="inline-block font-medium text-brand-600"
              >{{ e.provider_reference || 'Lihat invoice' }}</RouterLink
            >
          </li>
        </ul>
      </template>
      <div v-if="total > 0" class="border-t p-3">
        <DataPagination
          v-model:page="page"
          v-model:per-page="perPage"
          :total="total"
          item-label="transaksi"
        />
      </div>
    </BaseCard>
  </section>
</template>
