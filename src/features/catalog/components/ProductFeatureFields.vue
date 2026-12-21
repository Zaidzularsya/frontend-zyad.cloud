<script setup lang="ts">
import { computed } from 'vue'

import type { CatalogFeatureDef } from '@/features/catalog/api/catalog.api'
import { limitError } from '@/features/catalog/utils/entitlement-rows'
import type { ProductForm } from '@/features/catalog/utils/product-form'
import { digitsOnly } from '@/features/catalog/utils/rupiah'

// Fitur yang diizinkan Zyad untuk dijual tenant: centang, atau angka dengan batas atas.
const props = defineProps<{
  modelValue: ProductForm
  defs: CatalogFeatureDef[]
  maxByKey: Record<string, number>
  failed: boolean
  error: string
}>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: ProductForm): void
  (e: 'retry'): void
}>()

const rows = computed(() => new Map(props.modelValue.features.map((r) => [r.key, r.raw])))
// Fitur yang tidak lagi boleh dijual ditolak backend, jadi harus dilepas sebelum menyimpan.
const retired = computed(() =>
  props.modelValue.features.filter((r) => !props.defs.some((d) => d.key === r.key)),
)

function set(key: string, raw: string | boolean | undefined) {
  const features = props.modelValue.features.filter((r) => r.key !== key)
  if (raw !== undefined) features.push({ key, raw, displayLabel: '' })
  emit('update:modelValue', { ...props.modelValue, features })
}

function onNumber(key: string, event: Event) {
  const input = event.target as HTMLInputElement
  input.value = digitsOnly(input.value, 9)
  set(key, input.value === '' ? undefined : input.value)
}

// Nama registry ditulis untuk admin Zyad; tenant membaca istilah yang dikenalnya.
const NAMES: Record<string, string> = { 'landing.page_activation': 'Aktifkan landing page' }
const nameOf = (def: CatalogFeatureDef) => NAMES[def.key] ?? def.name

const errorClass = 'text-sm text-red-700 dark:text-red-300'
const buttonClass =
  'min-h-11 rounded px-1 text-sm font-semibold text-brand-500 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300'
</script>

<template>
  <div class="ml-8 border-t border-gray-300 pt-2 dark:border-gray-700">
    <div v-if="failed" role="alert" :class="errorClass">
      Daftar fitur gagal dimuat. Fitur produk ini tidak akan diubah.
      <button type="button" :class="buttonClass" @click="emit('retry')">Coba lagi</button>
    </div>
    <template v-else>
      <template v-for="def in defs" :key="def.key">
        <label
          v-if="def.value_type === 'boolean'"
          class="flex min-h-11 cursor-pointer items-center gap-3"
        >
          <input
            :id="`feature-${def.key}`"
            type="checkbox"
            :checked="rows.get(def.key) === true"
            class="size-5 shrink-0 accent-brand-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            @change="set(def.key, ($event.target as HTMLInputElement).checked || undefined)"
          />
          {{ nameOf(def) }}
        </label>
        <div v-else class="py-1.5">
          <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <label :for="`feature-${def.key}`">
              {{ nameOf(def) }}
              <span class="block text-sm text-gray-600 dark:text-gray-400">
                Paling banyak {{ (maxByKey[def.key] ?? 0).toLocaleString('id-ID') }}
              </span>
            </label>
            <input
              :id="`feature-${def.key}`"
              :value="String(rows.get(def.key) ?? '')"
              inputmode="numeric"
              autocomplete="off"
              placeholder="Tidak diberikan"
              :aria-invalid="!!limitError(rows.get(def.key) ?? '1', maxByKey[def.key])"
              class="min-h-11 w-44 rounded-lg border border-gray-500 bg-white px-3 py-2 text-base outline-none placeholder:text-gray-600 focus-visible:ring-3 focus-visible:ring-brand-500/60 aria-invalid:border-2 aria-invalid:border-red-600 dark:bg-gray-950 dark:placeholder:text-gray-400"
              @input="onNumber(def.key, $event)"
            />
          </div>
        </div>
      </template>
      <div v-for="row in retired" :key="row.key" class="flex items-center justify-between gap-3">
        <p :class="errorClass">{{ row.key }} tidak bisa dijual lagi. Hapus dulu untuk menyimpan.</p>
        <button
          type="button"
          :class="buttonClass"
          :aria-label="`Hapus fitur ${row.key}`"
          @click="set(row.key, undefined)"
        >
          Hapus
        </button>
      </div>
      <p v-if="error" role="alert" :class="errorClass">{{ error }}</p>
    </template>
  </div>
</template>
