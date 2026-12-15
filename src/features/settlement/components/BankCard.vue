<script setup lang="ts">
import { computed, ref } from 'vue'
import { Copy, Cpu, Eye, EyeOff } from 'lucide-vue-next'
import BankLogo from '@/features/settlement/components/BankLogo.vue'
import { useCopyText } from '@/features/settlement/composables/useCopyText'
import { bankBrand, formatMaskedNumber } from '@/features/settlement/config/banks'

const props = defineProps<{
  bankCode: string
  bankName: string
  accountNumber: string
  holderName: string
  state: 'verified' | 'pending'
  /** Tampilkan tombol lihat/sembunyikan dan salin nomor. Hanya bila accountNumber berisi nomor lengkap. */
  revealable?: boolean
}>()

const revealed = ref(false)
const copy = useCopyText()
// Nomor lengkap dikelompokkan per 4 digit agar mudah dicocokkan dengan buku tabungan.
const displayNumber = computed(() =>
  revealed.value
    ? props.accountNumber.replace(/(\d{4})(?=\d)/g, '$1 ')
    : formatMaskedNumber(props.accountNumber),
)

const brand = computed(() => bankBrand(props.bankCode))
const textClass = computed(() => (brand.value.text === 'dark' ? 'text-gray-900' : 'text-white'))
const actionClass = computed(() =>
  brand.value.text === 'dark' ? 'bg-black/10 hover:bg-black/20' : 'bg-white/15 hover:bg-white/25',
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
      <Cpu class="mb-2 h-6 w-6" aria-hidden="true" />
      <p
        data-testid="account-number"
        class="text-lg font-semibold tracking-widest tabular-nums sm:text-xl"
      >
        {{ displayNumber }}
      </p>
      <p class="mt-0.5 truncate text-xs font-normal">{{ bankName }}</p>
    </div>

    <div class="flex items-end justify-between gap-3">
      <p
        data-testid="holder"
        class="min-w-0 truncate text-sm font-medium tracking-wide uppercase"
        :title="holderName"
      >
        {{ holderName.toUpperCase() }}
      </p>
      <div v-if="revealable || $slots.actions" class="flex shrink-0 items-center gap-1">
        <template v-if="revealable">
          <button
            type="button"
            data-testid="toggle-number"
            class="flex h-11 w-11 items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-current"
            :class="actionClass"
            :aria-label="revealed ? 'Sembunyikan nomor rekening' : 'Tampilkan nomor rekening'"
            :aria-pressed="revealed"
            @click="revealed = !revealed"
          >
            <EyeOff v-if="revealed" class="h-4 w-4" aria-hidden="true" />
            <Eye v-else class="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            data-testid="copy-number"
            class="flex h-11 w-11 items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-current"
            :class="actionClass"
            aria-label="Salin nomor rekening"
            @click="copy(accountNumber, 'Nomor rekening')"
          >
            <Copy class="h-4 w-4" aria-hidden="true" />
          </button>
        </template>
        <slot name="actions" />
      </div>
    </div>
  </div>
</template>
