<script setup lang="ts">
import { computed } from 'vue'
import { Cpu } from 'lucide-vue-next'
import BankLogo from '@/features/settlement/components/BankLogo.vue'
import { bankBrand, formatMaskedNumber } from '@/features/settlement/config/banks'

const props = defineProps<{
  bankCode: string
  bankName: string
  accountNumber: string
  holderName: string
  state: 'verified' | 'pending'
}>()

const brand = computed(() => bankBrand(props.bankCode))
const textClass = computed(() => (brand.value.text === 'dark' ? 'text-gray-900' : 'text-white'))
const mutedClass = computed(() =>
  brand.value.text === 'dark' ? 'text-gray-900/80' : 'text-white/80',
)
const background = computed(
  () => `background: linear-gradient(135deg, ${brand.value.from}, ${brand.value.to})`,
)
</script>

<template>
  <div
    class="relative flex aspect-[1.586/1] w-full max-w-sm flex-col justify-between overflow-hidden rounded-2xl p-4 shadow-md sm:p-5"
    :class="[textClass, state === 'pending' ? 'opacity-70 saturate-50' : '']"
    :style="background"
  >
    <div class="flex items-start justify-between gap-3">
      <BankLogo :code="bankCode" :bank-name="bankName" />
      <div v-if="$slots.badge" class="shrink-0"><slot name="badge" /></div>
    </div>

    <div class="min-w-0">
      <Cpu class="mb-2 h-6 w-6 opacity-70" aria-hidden="true" />
      <p class="text-lg font-semibold tracking-widest tabular-nums sm:text-xl">
        {{ formatMaskedNumber(accountNumber) }}
      </p>
      <p class="mt-0.5 truncate text-xs" :class="mutedClass">{{ bankName }}</p>
    </div>

    <div class="flex items-end justify-between gap-3">
      <p
        data-testid="holder"
        class="min-w-0 truncate text-sm font-medium tracking-wide uppercase"
        :title="holderName"
      >
        {{ holderName.toUpperCase() }}
      </p>
      <div v-if="$slots.actions" class="shrink-0"><slot name="actions" /></div>
    </div>
  </div>
</template>
