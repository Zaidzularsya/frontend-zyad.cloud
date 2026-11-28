<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { bankBrand } from '@/features/settlement/config/banks'

const props = withDefaults(
  defineProps<{ code: string; bankName?: string; size?: 'sm' | 'md'; decorative?: boolean }>(),
  {
    bankName: '',
    decorative: false,
    size: 'md',
  },
)

const brand = computed(() => bankBrand(props.code))
const failed = ref(false)
watch(
  () => props.code,
  () => {
    failed.value = false
  },
)
const sizeClass = computed(() => (props.size === 'sm' ? 'h-7 w-12 p-1' : 'h-9 w-16 p-1.5'))
</script>

<template>
  <span
    data-bank-logo
    class="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white shadow-sm ring-1 ring-black/5"
    :class="sizeClass"
  >
    <img
      v-if="brand.logo && !failed"
      :src="brand.logo"
      :alt="decorative ? '' : `Logo ${bankName || brand.code}`"
      class="h-full w-full object-contain"
      @error="failed = true"
    />
    <span v-else class="text-xs font-bold tracking-wide text-slate-700">{{ brand.monogram }}</span>
  </span>
</template>
