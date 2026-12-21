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
  loading?: boolean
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

function rowLimitError(key: string): string | null {
  const raw = rows.value.get(key)
  if (raw === undefined || raw === '') return null
  return limitError(raw, props.maxByKey[key])
}

// Nama registry ditulis untuk admin Zyad; tenant membaca istilah yang dikenalnya.
const NAMES: Record<string, string> = { 'landing.page_activation': 'Aktifkan landing page' }
const nameOf = (def: CatalogFeatureDef) => NAMES[def.key] ?? def.name

const errorClass = 'text-sm font-medium text-red-700 dark:text-red-300'
const buttonClass =
  'inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-brand-500 underline underline-offset-4 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:text-brand-200'
</script>

<template>
  <div
    class="rounded-xl border border-gray-200 bg-gray-50/70 p-4 dark:border-gray-800 dark:bg-gray-950/60"
  >
    <p
      v-if="loading && !failed && defs.length === 0"
      class="py-2 text-sm text-gray-600 dark:text-gray-400"
      role="status"
    >
      Memuat daftar fitur...
    </p>
    <div
      v-else-if="failed"
      role="alert"
      class="flex flex-wrap items-center gap-2"
      :class="errorClass"
    >
      <span>Daftar fitur gagal dimuat.</span>
      <button type="button" :class="buttonClass" @click="emit('retry')">Coba lagi</button>
    </div>
    <div v-else class="divide-y divide-gray-200/80 dark:divide-gray-800">
      <template v-for="def in defs" :key="def.key">
        <label
          v-if="def.value_type === 'boolean'"
          class="flex min-h-11 cursor-pointer items-center gap-3 py-1.5 text-sm font-medium text-gray-900 dark:text-gray-100"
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
        <div v-else class="py-2.5">
          <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <label
              :for="`feature-${def.key}`"
              class="text-sm font-medium text-gray-900 dark:text-gray-100"
            >
              {{ nameOf(def) }}
              <span
                v-if="maxByKey[def.key] !== undefined"
                class="block text-xs font-normal text-gray-600 dark:text-gray-400"
              >
                Paling banyak {{ maxByKey[def.key]!.toLocaleString('id-ID') }}
              </span>
            </label>
            <input
              :id="`feature-${def.key}`"
              :value="String(rows.get(def.key) ?? '')"
              inputmode="numeric"
              autocomplete="off"
              placeholder="Tidak diberikan"
              :aria-invalid="!!rowLimitError(def.key)"
              :aria-describedby="rowLimitError(def.key) ? `feature-${def.key}-error` : undefined"
              class="min-h-11 w-44 rounded-xl border border-gray-500 bg-white px-3 py-2 text-base tabular-nums outline-none placeholder:text-gray-500 focus:border-brand-500 focus-visible:ring-3 focus-visible:ring-brand-500/60 aria-invalid:border-2 aria-invalid:border-red-600 dark:border-gray-500 dark:bg-gray-950 dark:placeholder:text-gray-400 dark:aria-invalid:border-red-400"
              @input="onNumber(def.key, $event)"
            />
          </div>
          <p
            v-if="rowLimitError(def.key)"
            :id="`feature-${def.key}-error`"
            class="mt-1 text-xs font-medium text-red-700 dark:text-red-300"
          >
            {{ rowLimitError(def.key) }}
          </p>
        </div>
      </template>

      <div
        v-for="row in retired"
        :key="row.key"
        class="flex items-center justify-between gap-3 py-2"
      >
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
    </div>
    <p v-if="error" role="alert" class="mt-2" :class="errorClass">{{ error }}</p>
  </div>
</template>
