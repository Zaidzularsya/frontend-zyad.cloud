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
  // Pesan error per key batas (ditampilkan saat validasi simpan gagal atau angka 0).
  errors?: Record<string, string>
}>()
const emit = defineEmits<{ (e: 'change', key: string, value: number | undefined): void }>()

const GB = 1024
const inGb = (value: number | undefined) => value !== undefined && value >= GB && value % GB === 0
const sizeKey = props.limits.find((l) => l.size)?.key
const unit = ref<'MB' | 'GB'>(sizeKey && inGb(props.form.limits[sizeKey]) ? 'GB' : 'MB')
let editingStorage = false

// Nilai dari luar (Salin isi dari, Samakan, Urungkan) bisa berubah ke kelipatan GB atau bukan.
watch(
  () => (sizeKey ? props.form.limits[sizeKey] : undefined),
  (value) => {
    if (value === undefined) return
    if (value % GB !== 0) unit.value = 'MB'
    else if (!editingStorage && inGb(value)) unit.value = 'GB'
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
  editingStorage = Boolean(l.size)
  write(l, input.value)
  editingStorage = false
}

function onUnit(l: LimitDef, event: Event) {
  const digits = shown(l)
  unit.value = (event.target as HTMLSelectElement).value as 'MB' | 'GB'
  editingStorage = true
  write(l, digits)
  editingStorage = false
}

function differs(l: LimitDef): boolean {
  if (!props.compare) return false
  return (
    effectiveLimit(props.form, l.key, props.base) !==
    effectiveLimit(props.compare.form, l.key, props.base)
  )
}

function errorFor(l: LimitDef): string {
  if (props.form.limits[l.key] === 0) return 'Isi minimal 1.'
  return props.errors?.[l.key] ?? ''
}

function describedBy(l: LimitDef): string | undefined {
  const ids: string[] = []
  if (errorFor(l)) ids.push(`${l.key}-error`)
  if (props.compare) ids.push(`${l.key}-compare`)
  return ids.length ? ids.join(' ') : undefined
}

const field =
  'min-h-11 w-full rounded-xl border bg-white px-3 py-2 text-base tabular-nums outline-none transition-colors placeholder:text-gray-500 focus-visible:ring-3 focus-visible:ring-brand-500/60 max-sm:px-2.5 dark:bg-gray-950 dark:placeholder:text-gray-400 dark:focus-visible:ring-brand-300/70'
</script>

<template>
  <table class="w-full border-collapse">
    <thead class="max-sm:sr-only">
      <tr
        class="text-left text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400"
      >
        <th scope="col" class="pb-2.5">Batas</th>
        <th scope="col" class="w-56 pb-2.5">Paket ini</th>
        <th v-if="compare" scope="col" class="w-36 pb-2.5 pl-5">{{ compare.name }}</th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="l in limits"
        :key="l.key"
        class="border-t border-gray-200/80 transition-colors hover:bg-gray-50/70 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_9.5rem] max-sm:items-start max-sm:gap-x-3 max-sm:py-3 dark:border-gray-800 dark:hover:bg-gray-800/30"
      >
        <td class="py-2.5 pr-3 max-sm:p-0 max-sm:pt-1">
          <label :for="l.key" class="font-medium text-gray-900 dark:text-gray-100">
            {{ l.name }}
          </label>
          <p
            v-if="compare"
            class="mt-0.5 text-xs tabular-nums text-gray-600 sm:hidden dark:text-gray-400"
          >
            {{ compare.name }}: {{ shownLimit(l, effectiveLimit(compare.form, l.key, base)) }}
          </p>
        </td>
        <td class="py-2 max-sm:p-0">
          <div class="flex gap-1.5">
            <input
              :id="l.key"
              :value="shown(l)"
              :placeholder="placeholder(l)"
              :aria-invalid="!!errorFor(l)"
              :aria-describedby="describedBy(l)"
              inputmode="numeric"
              autocomplete="off"
              :class="[
                field,
                errorFor(l)
                  ? 'border-2 border-red-600 dark:border-red-400'
                  : differs(l)
                    ? 'border-brand-500 bg-brand-50/70 font-medium dark:border-brand-400 dark:bg-brand-950/60'
                    : 'border-gray-500 dark:border-gray-500',
              ]"
              @input="onInput(l, $event)"
            />
            <select
              v-if="l.size"
              :value="unit"
              aria-label="Satuan storage"
              class="!w-18 shrink-0 !px-2"
              :class="[field, 'border-gray-500 dark:border-gray-500']"
              @change="onUnit(l, $event)"
            >
              <option>MB</option>
              <option>GB</option>
            </select>
          </div>
          <p
            v-if="errorFor(l)"
            :id="`${l.key}-error`"
            class="mt-1 text-xs font-medium text-red-700 dark:text-red-300"
          >
            {{ errorFor(l) }}
          </p>
        </td>
        <td
          v-if="compare"
          :id="`${l.key}-compare`"
          class="py-2.5 pl-5 text-sm tabular-nums text-gray-600 max-sm:hidden dark:text-gray-400"
        >
          {{ shownLimit(l, effectiveLimit(compare.form, l.key, base)) }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
