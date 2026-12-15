<script setup lang="ts">
import { computed, type Component } from 'vue'
import { ArrowDownLeft, ArrowUpRight, Info, SlidersHorizontal, Wallet } from 'lucide-vue-next'

import { formatRupiah } from '@/features/crm/quotations/utils/quotation-editor'
import type { OwnBalance } from '@/features/settlement/api/settlement.api'

const props = defineProps<{ balance: OwnBalance | undefined; failed?: boolean }>()

const money = (value: string | undefined) => (value === undefined ? '-' : formatRupiah(value))
const count = (n: number | undefined, unit: string) => (n === undefined ? '' : `${n} ${unit}`)

// Ikon menandai arah dana terhadap saldo (masuk / keluar / koreksi), bukan dekorasi.
const rows = computed<
  { key: string; label: string; value: string; hint: string; icon: Component }[]
>(() => [
  {
    key: 'paid_in',
    label: 'Masuk',
    value: money(props.balance?.paid_in),
    hint: count(props.balance?.payment_count, 'pembayaran'),
    icon: ArrowDownLeft,
  },
  {
    key: 'settled',
    label: 'Disetor',
    value: money(props.balance?.settled),
    hint: count(props.balance?.settlement_count, 'kali setor'),
    icon: ArrowUpRight,
  },
  {
    key: 'adjusted',
    label: 'Penyesuaian',
    value: money(props.balance?.adjusted),
    hint: 'Koreksi oleh tim Zyad',
    icon: SlidersHorizontal,
  },
])
</script>

<template>
  <!-- Satu-satunya aksen gradasi brand di halaman ini: saldo adalah fokus utama halaman. -->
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

    <dl class="grid grid-cols-1 gap-3 border-t border-white/20 pt-4 text-sm sm:grid-cols-3">
      <div v-for="r in rows" :key="r.key" class="min-w-0" :data-testid="`metric-${r.key}`">
        <dt class="flex items-center gap-1.5 text-white">
          <component :is="r.icon" class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {{ r.label }}
        </dt>
        <dd class="mt-0.5 truncate font-medium tabular-nums" :title="r.value">{{ r.value }}</dd>
        <dd v-if="r.hint" class="text-xs text-white">{{ r.hint }}</dd>
      </div>
    </dl>

    <p class="flex items-start gap-2 text-xs text-white">
      <Info class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Pembayaran online masuk ke rekening Zyad dan disetor manual oleh tim Zyad.
    </p>
  </section>
</template>
