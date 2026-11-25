<script setup lang="ts">
import { computed } from 'vue'
import { Info, Wallet } from 'lucide-vue-next'

import { formatRupiah } from '@/features/crm/quotations/utils/quotation-editor'
import type { SettlementBalance } from '@/features/settlement/api/settlement.api'

const props = defineProps<{ balance: SettlementBalance | undefined; failed?: boolean }>()

const money = (value: string | undefined) => (value === undefined ? '-' : formatRupiah(value))

const rows = computed(() => [
  { key: 'paid_in', label: 'Masuk', value: money(props.balance?.paid_in) },
  { key: 'settled', label: 'Disetor', value: money(props.balance?.settled) },
  { key: 'adjusted', label: 'Penyesuaian', value: money(props.balance?.adjusted) },
])
</script>

<template>
  <!-- Satu-satunya aksen gradasi brand di halaman ini. -->
  <section
    class="flex flex-col justify-between gap-5 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 p-5 text-white shadow-md sm:p-6"
    aria-labelledby="balance-heading"
  >
    <div>
      <div class="flex items-center gap-2 text-sm text-white">
        <Wallet class="h-4 w-4" aria-hidden="true" />
        <h2 id="balance-heading" class="font-medium">Saldo siap disetor</h2>
      </div>
      <p class="mt-2 text-3xl font-semibold tabular-nums sm:text-4xl" data-testid="balance-value">
        {{ money(balance?.balance) }}
      </p>
      <p v-if="failed" role="alert" class="mt-1 text-sm text-white">Saldo belum dapat dimuat</p>
    </div>

    <dl class="grid grid-cols-1 gap-3 sm:grid-cols-3 border-t border-white/20 pt-4 text-sm">
      <div v-for="r in rows" :key="r.key" class="min-w-0">
        <dt class="text-white">{{ r.label }}</dt>
        <dd class="mt-0.5 truncate font-medium tabular-nums" :title="r.value">{{ r.value }}</dd>
      </div>
    </dl>

    <p class="flex items-start gap-2 text-xs text-white">
      <Info class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Pembayaran online masuk ke rekening Zyad dan disetor manual oleh tim Zyad.
    </p>
  </section>
</template>
