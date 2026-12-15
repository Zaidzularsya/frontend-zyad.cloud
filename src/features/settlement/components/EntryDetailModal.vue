<script setup lang="ts">
import { computed } from 'vue'
import { Copy } from 'lucide-vue-next'
import { RouterLink } from 'vue-router'

import BaseModal from '@/components/ui/BaseModal.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import type { SettlementEntry } from '@/features/settlement/api/settlement.api'
import { useCopyText } from '@/features/settlement/composables/useCopyText'
import { formatDateWib, formatTimeWib, signedAmount } from '@/features/settlement/utils/ledger-view'
import { entryKindLabel } from '@/features/settlement/utils/settlement'

const props = defineProps<{
  entry: SettlementEntry | null
  invoiceBase: string
  kindTone: Record<string, Tone>
}>()
defineEmits<{ (e: 'close'): void }>()

const copy = useCopyText()

// Keterangan default per jenis: pembayaran online tidak punya catatan, tapi bukan berarti kosong makna.
const description = computed(() => {
  const e = props.entry
  if (!e) return ''
  if (e.note) return e.note
  return e.kind === 'payment' ? 'Pembayaran invoice online' : '-'
})
</script>

<template>
  <BaseModal
    :open="!!entry"
    title="Rincian transaksi"
    width-class="max-w-md"
    @close="$emit('close')"
  >
    <div v-if="entry" class="space-y-5" data-testid="entry-detail">
      <div class="rounded-xl bg-gray-50 p-4 text-center dark:bg-gray-800">
        <StatusBadge
          :tone="kindTone[entry.kind] ?? 'neutral'"
          :label="entryKindLabel(entry.kind)"
        />
        <p
          class="mt-2 text-2xl font-semibold tabular-nums"
          :class="entry.kind === 'payment' ? 'text-emerald-700 dark:text-emerald-400' : ''"
        >
          {{ signedAmount(entry) }}
        </p>
        <p class="mt-1 text-xs text-gray-600 dark:text-gray-400">
          {{ formatDateWib(entry.occurred_at) }}, {{ formatTimeWib(entry.occurred_at) }}
        </p>
      </div>

      <dl class="divide-y text-sm dark:divide-gray-800">
        <div class="flex justify-between gap-4 py-2.5">
          <dt class="shrink-0 text-gray-600 dark:text-gray-400">Keterangan</dt>
          <dd class="break-words text-right">{{ description }}</dd>
        </div>
        <div
          v-if="entry.kind === 'settlement' && entry.payout_account"
          class="flex justify-between gap-4 py-2.5"
        >
          <dt class="shrink-0 text-gray-600 dark:text-gray-400">Rekening tujuan</dt>
          <dd class="text-right">
            {{ entry.payout_account.bank_name }} {{ entry.payout_account.account_number_masked }}
          </dd>
        </div>
        <div v-if="entry.invoice_id" class="flex justify-between gap-4 py-2.5">
          <dt class="shrink-0 text-gray-600 dark:text-gray-400">Invoice</dt>
          <dd>
            <RouterLink
              :to="`${invoiceBase}/invoices/${entry.invoice_id}`"
              class="font-medium text-brand-600 hover:underline dark:text-brand-400"
              >Buka invoice</RouterLink
            >
          </dd>
        </div>
      </dl>

      <div v-if="entry.provider_reference">
        <p class="mb-1.5 text-xs text-gray-600 dark:text-gray-400">Referensi pembayaran</p>
        <div
          class="flex items-center justify-between gap-2 rounded-lg border bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-800"
        >
          <code class="break-all text-xs" data-testid="detail-reference">{{
            entry.provider_reference
          }}</code>
          <button
            type="button"
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-gray-600 outline-none hover:bg-gray-200 focus-visible:ring-4 focus-visible:ring-brand-100 dark:text-gray-300 dark:hover:bg-gray-700 dark:focus-visible:ring-brand-900"
            aria-label="Salin referensi pembayaran"
            @click="copy(entry.provider_reference, 'Referensi pembayaran')"
          >
            <Copy class="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  </BaseModal>
</template>
