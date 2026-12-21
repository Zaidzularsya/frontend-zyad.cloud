<script setup lang="ts">
import { ref, watch } from 'vue'

import {
  effectiveLimit,
  isBaseSet,
  shownLimit,
  type BaseValues,
  type LimitDef,
  type PackageForm,
} from '@/features/catalog/utils/package-form'
import { digitsOnly } from '@/features/catalog/utils/rupiah'

const props = defineProps<{
  limits: LimitDef[]
  form: PackageForm
  base: BaseValues
  // Paket pembanding; tidak ada saat mengubah akses dasar.
  compare?: { name: string; form: PackageForm }
}>()
const emit = defineEmits<{ (e: 'change', key: string, value: number | undefined): void }>()

const GB = 1024
const inGb = (value: number | undefined) => value !== undefined && value >= GB && value % GB === 0
const sizeKey = props.limits.find((l) => l.size)?.key
const unit = ref<'MB' | 'GB'>(sizeKey && inGb(props.form.limits[sizeKey]) ? 'GB' : 'MB')
// Nilai dari luar (Samakan, Urungkan) bisa tidak genap dalam GB.
watch(
  () => (sizeKey ? props.form.limits[sizeKey] : undefined),
  (value) => {
    if (value !== undefined && value % GB !== 0) unit.value = 'MB'
  },
)

function shown(l: LimitDef): string {
  const value = props.form.limits[l.key]
  if (value === undefined) return ''
  return String(l.size && unit.value === 'GB' ? value / GB : value)
}

function placeholder(l: LimitDef): string {
  if (isBaseSet(props.form.system) && l.required) return 'Wajib diisi'
  const limits = { ...props.form.limits }
  delete limits[l.key]
  const value = effectiveLimit({ ...props.form, limits }, l.key, props.base)
  return value === Infinity ? 'Tanpa batas' : `Dasar: ${shownLimit(l, value)}`
}

function write(l: LimitDef, raw: string) {
  const digits = digitsOnly(raw, 8)
  const factor = l.size && unit.value === 'GB' ? GB : 1
  emit('change', l.key, digits === '' ? undefined : Number(digits) * factor)
}

function onInput(l: LimitDef, event: Event) {
  const input = event.target as HTMLInputElement
  input.value = digitsOnly(input.value, 8)
  write(l, input.value)
}

function onUnit(l: LimitDef, event: Event) {
  const digits = shown(l)
  unit.value = (event.target as HTMLSelectElement).value as 'MB' | 'GB'
  write(l, digits)
}

function differs(l: LimitDef): boolean {
  if (!props.compare) return false
  return (
    effectiveLimit(props.form, l.key, props.base) !==
    effectiveLimit(props.compare.form, l.key, props.base)
  )
}

const field =
  'min-h-11 w-full rounded-lg border bg-white px-3 py-2 text-base tabular-nums outline-none placeholder:text-gray-600 focus-visible:ring-3 focus-visible:ring-brand-500/60 dark:bg-gray-900 dark:placeholder:text-gray-400 dark:focus-visible:ring-brand-300/70'
</script>

<template>
  <table class="w-full border-collapse">
    <thead class="max-sm:sr-only">
      <tr class="text-left text-sm text-gray-600 dark:text-gray-400">
        <th scope="col" class="pb-2 font-semibold">Batas</th>
        <th scope="col" class="w-58 pb-2 font-semibold">Paket ini</th>
        <th v-if="compare" scope="col" class="w-36 pb-2 pl-5 font-semibold">{{ compare.name }}</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="l in limits"
        :key="l.key"
        class="border-t border-gray-300 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_8.75rem] max-sm:items-center max-sm:gap-x-3 max-sm:py-2.5 dark:border-gray-700"
      >
        <td class="py-1.5 max-sm:p-0">
          <label :for="l.key" class="font-medium">{{ l.name }}</label>
        </td>
        <td class="py-1.5 max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1 max-sm:p-0">
          <div class="flex gap-1.5 max-sm:flex-col">
            <input
              :id="l.key"
              :value="shown(l)"
              :placeholder="placeholder(l)"
              :aria-invalid="form.limits[l.key] === 0"
              :aria-describedby="compare ? `${l.key}-compare` : undefined"
              inputmode="numeric"
              autocomplete="off"
              :class="[
                field,
                form.limits[l.key] === 0
                  ? 'border-2 border-red-600 dark:border-red-400'
                  : differs(l)
                    ? 'border-brand-500 bg-brand-50 dark:border-brand-300 dark:bg-brand-900/50'
                    : 'border-gray-500',
              ]"
              @input="onInput(l, $event)"
            />
            <select
              v-if="l.size"
              :value="unit"
              aria-label="Satuan storage"
              class="sm:!w-19 sm:shrink-0 sm:!px-2"
              :class="[field, 'border-gray-500']"
              @change="onUnit(l, $event)"
            >
              <option>MB</option>
              <option>GB</option>
            </select>
          </div>
        </td>
        <td
          v-if="compare"
          :id="`${l.key}-compare`"
          class="py-1.5 pl-5 text-sm tabular-nums max-sm:p-0"
        >
          <span class="sm:hidden">{{ compare.name }}: </span
          >{{ shownLimit(l, effectiveLimit(compare.form, l.key, base)) }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
