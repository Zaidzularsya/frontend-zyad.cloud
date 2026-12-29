<script setup lang="ts">
import { computed } from 'vue'
import { AlertCircle, CheckCircle2 } from 'lucide-vue-next'

import {
  extractIndonesianLocalDigits,
  formatIndonesianPhoneDisplay,
  toCanonicalIndonesianPhone,
} from '../utils/onboarding-draft'

const props = defineProps<{
  modelValue: string
  id?: string
  error?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const localDigits = computed(() => extractIndonesianLocalDigits(props.modelValue))
const formattedPreview = computed(() => formatIndonesianPhoneDisplay(localDigits.value))
const isValidLength = computed(
  () => localDigits.value.length >= 9 && localDigits.value.length <= 13,
)

function onInput(event: Event) {
  const raw = (event.target as HTMLInputElement).value
  const canonical = toCanonicalIndonesianPhone(raw)
  emit('update:modelValue', canonical)
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between gap-2">
      <label
        :for="id || 'talent-whatsapp'"
        class="block text-sm font-semibold text-gray-800 dark:text-gray-100"
      >
        Nomor WhatsApp Aktif <span class="text-red-600">*</span>
      </label>
      <span
        v-if="formattedPreview && isValidLength && !error"
        class="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-teal-800 dark:bg-teal-950/60 dark:text-teal-200"
      >
        <CheckCircle2 class="size-3.5" aria-hidden="true" />
        {{ formattedPreview }}
      </span>
    </div>

    <div
      class="mt-1.5 flex overflow-hidden rounded-xl border bg-white transition-all focus-within:ring-4 dark:bg-gray-900"
      :class="
        error
          ? 'border-red-500 focus-within:border-red-600 focus-within:ring-red-500/15'
          : 'border-gray-300 focus-within:border-[#0369A1] focus-within:ring-[#0369A1]/15 dark:border-gray-700'
      "
    >
      <div
        class="flex shrink-0 items-center gap-2 border-r border-gray-200 bg-sky-50/80 px-3.5 text-sm font-bold text-[#0369A1] dark:border-gray-700 dark:bg-sky-950/50 dark:text-sky-200"
        title="Kode negara Indonesia (+62)"
      >
        <span
          class="rounded bg-[#0369A1] px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white dark:bg-sky-500 dark:text-slate-950"
        >
          ID
        </span>
        <span class="tabular-nums">+62</span>
      </div>

      <input
        :id="id || 'talent-whatsapp'"
        :value="localDigits"
        type="tel"
        inputmode="numeric"
        autocomplete="tel-national"
        maxlength="15"
        placeholder="812-3456-7890"
        :aria-invalid="error ? 'true' : undefined"
        class="min-h-11 min-w-0 w-full bg-transparent px-3.5 py-2.5 text-sm font-medium tabular-nums text-gray-900 outline-none placeholder:text-gray-400 dark:text-white"
        @input="onInput"
      />
    </div>

    <p
      v-if="error"
      role="alert"
      class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-300"
    >
      <AlertCircle class="size-3.5 shrink-0" aria-hidden="true" />
      <span>{{ error }}</span>
    </p>
    <p v-else class="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
      Masukkan tanpa angka 0 di depan, mis.
      <span class="font-semibold tabular-nums">812-3456-7890</span>.
    </p>
  </div>
</template>
