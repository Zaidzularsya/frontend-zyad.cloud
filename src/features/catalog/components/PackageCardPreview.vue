<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'

import {
  cardLines,
  withTax,
  type BaseValues,
  type CardLine,
  type PackageForm,
} from '@/features/catalog/utils/package-form'
import { formatRupiah } from '@/features/catalog/utils/rupiah'

const SHORT = 7

const props = defineProps<{ form: PackageForm; base: BaseValues }>()
const emit = defineEmits<{ (e: 'text', key: string, value: string | undefined): void }>()

const yearly = ref(false)
const all = ref(false)
const editing = ref(false)
const card = ref<HTMLElement | null>(null)

const lines = computed(() => cardLines(props.form, props.base))
const visible = computed(() =>
  all.value || editing.value ? lines.value : lines.value.slice(0, SHORT),
)
const annual = computed(() => (props.form.sellAnnual && props.form.annual) || 0)
const price = computed(() => {
  const { form } = props
  if (form.system === 'free') return { amount: 'Gratis', note: '' }
  if (yearly.value && annual.value) {
    const total = withTax(annual.value, form.tax)
    return {
      amount: formatRupiah(total),
      note: `per tahun, setara ${formatRupiah(total / 12)} per bulan`,
    }
  }
  return {
    amount: form.monthly ? formatRupiah(withTax(form.monthly, form.tax)) : 'Rp ...',
    note: 'per bulan, termasuk pajak',
  }
})

function write(line: CardLine, event: Event) {
  const value = (event.target as HTMLInputElement).value
  emit('text', line.key, !value.trim() || value === line.original ? undefined : value)
}

async function toggleEditing() {
  editing.value = !editing.value
  if (!editing.value) return
  await nextTick()
  card.value?.querySelector<HTMLInputElement>('li input')?.focus()
}

const textButton =
  'block min-h-11 rounded text-left text-sm font-semibold text-brand-500 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300'
</script>

<template>
  <div
    ref="card"
    class="rounded-2xl border border-gray-300 bg-white px-6 py-6 [overflow-wrap:anywhere] dark:border-gray-700 dark:bg-gray-900"
  >
    <div
      v-if="annual"
      class="mb-4 flex overflow-hidden rounded-lg border border-gray-500"
      role="group"
      aria-label="Periode"
    >
      <button
        v-for="option in [
          { label: 'Bulanan', value: false },
          { label: 'Tahunan', value: true },
        ]"
        :key="option.label"
        type="button"
        :aria-pressed="yearly === option.value"
        class="min-h-11 flex-1 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500"
        :class="
          yearly === option.value
            ? 'bg-brand-50 font-bold text-brand-500 dark:bg-brand-900/60 dark:text-brand-300'
            : ''
        "
        @click="yearly = option.value"
      >
        {{ option.label }}
      </button>
    </div>

    <h3 class="text-xl font-semibold">{{ form.name.trim() || 'Nama paket' }}</h3>
    <p v-if="form.description.trim()" class="text-sm text-gray-600 dark:text-gray-400">
      {{ form.description }}
    </p>
    <p class="mt-4 text-3xl font-bold tracking-tight tabular-nums">{{ price.amount }}</p>
    <p class="text-sm tabular-nums text-gray-600 dark:text-gray-400">{{ price.note }}</p>

    <ul class="mt-4 border-t border-gray-300 pt-4 dark:border-gray-700">
      <li
        v-for="line in visible"
        :key="line.key"
        class="py-1"
        :class="{ 'font-semibold': line.extra }"
      >
        <input
          v-if="editing"
          :value="form.texts[line.key] ?? line.original"
          :placeholder="line.original"
          :aria-label="`Teks untuk ${line.original}`"
          maxlength="80"
          class="min-h-11 w-full rounded-lg border border-gray-500 bg-white px-3 py-2 text-base font-normal outline-none focus-visible:ring-3 focus-visible:ring-brand-500/60 dark:bg-gray-950 dark:focus-visible:ring-brand-300/70"
          @input="write(line, $event)"
        />
        <template v-else>{{ line.text }}</template>
      </li>
    </ul>

    <button
      v-if="!editing && lines.length > SHORT"
      type="button"
      :class="textButton"
      @click="all = !all"
    >
      {{ all ? 'Tampilkan ringkas' : `Lihat semua ${lines.length} isi paket` }}
    </button>
    <button type="button" :class="textButton" @click="toggleEditing">
      {{ editing ? 'Selesai mengubah teks' : 'Ubah teks di kartu' }}
    </button>
  </div>
</template>
