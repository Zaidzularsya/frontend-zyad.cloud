<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { Check } from 'lucide-vue-next'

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
const savingsPercent = computed(() => {
  const { monthly } = props.form
  if (!monthly || !annual.value || annual.value >= monthly * 12) return 0
  return Math.round((1 - annual.value / (monthly * 12)) * 100)
})
const price = computed(() => {
  const { form } = props
  if (form.system === 'free') return { amount: 'Gratis', note: 'untuk semua akun baru' }
  const taxSuffix = form.tax > 0 ? ', termasuk pajak' : ''
  if (yearly.value && annual.value) {
    const total = withTax(annual.value, form.tax)
    return {
      amount: formatRupiah(total),
      note: `per tahun${taxSuffix}, setara ${formatRupiah(total / 12)} per bulan`,
    }
  }
  return {
    amount: form.monthly ? formatRupiah(withTax(form.monthly, form.tax)) : 'Rp ...',
    note: `per bulan${taxSuffix}`,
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
  'inline-flex min-h-11 items-center rounded-lg px-1 text-left text-sm font-semibold text-brand-500 underline underline-offset-4 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:text-brand-200'
</script>

<template>
  <div
    ref="card"
    class="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm [overflow-wrap:anywhere] dark:border-gray-800 dark:bg-gray-900"
  >
    <div
      class="h-1.5 w-full"
      style="background: linear-gradient(100deg, #0ea5e9 0%, #2dd4bf 100%)"
      aria-hidden="true"
    />

    <div class="p-6">
      <div
        v-if="annual"
        class="mb-5 flex overflow-hidden rounded-xl border border-gray-300 bg-gray-50 p-1 dark:border-gray-700 dark:bg-gray-950"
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
          class="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-sm transition-all focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500"
          :class="
            yearly === option.value
              ? 'bg-white font-semibold text-brand-600 shadow-xs dark:bg-gray-800 dark:text-brand-300'
              : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200'
          "
          @click="yearly = option.value"
        >
          <span>{{ option.label }}</span>
          <span
            v-if="option.value && savingsPercent > 0"
            class="rounded-full bg-teal-50 px-1.5 py-0.5 text-[11px] font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300"
          >
            -{{ savingsPercent }}%
          </span>
        </button>
      </div>

      <h3 class="text-xl font-bold tracking-tight text-gray-950 dark:text-gray-50">
        {{ form.name.trim() || 'Nama paket' }}
      </h3>
      <p v-if="form.description.trim()" class="mt-1 text-sm text-gray-600 dark:text-gray-400">
        {{ form.description }}
      </p>

      <div class="mt-5">
        <p class="text-3xl font-bold tracking-tight tabular-nums text-gray-950 dark:text-gray-50">
          {{ price.amount }}
        </p>
        <p class="mt-0.5 text-sm tabular-nums text-gray-600 dark:text-gray-400">{{ price.note }}</p>
      </div>

      <div
        v-if="editing"
        class="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-50/70 px-3 py-2 text-xs text-brand-800 dark:bg-brand-950/60 dark:text-brand-200"
      >
        <span>Kosongkan baris untuk kembali ke teks otomatis.</span>
      </div>

      <ul class="mt-5 space-y-2 border-t border-gray-200 pt-5 dark:border-gray-800">
        <li
          v-for="line in visible"
          :key="line.key"
          class="text-sm"
          :class="
            editing
              ? ''
              : line.extra
                ? 'flex items-start gap-2.5 rounded-lg bg-brand-50/70 px-2.5 py-1.5 font-semibold text-brand-900 dark:bg-brand-950/50 dark:text-brand-200'
                : 'flex items-start gap-2.5 px-1 text-gray-700 dark:text-gray-200'
          "
        >
          <input
            v-if="editing"
            :value="form.texts[line.key] ?? line.original"
            :placeholder="line.original"
            :aria-label="`Teks untuk ${line.original}`"
            maxlength="80"
            class="min-h-11 w-full rounded-lg border border-gray-500 bg-white px-3 py-2 text-base font-normal text-gray-900 outline-none placeholder:text-gray-500 focus-visible:ring-3 focus-visible:ring-brand-500/60 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-400 dark:focus-visible:ring-brand-300/70"
            @input="write(line, $event)"
          />
          <template v-else>
            <Check
              class="mt-0.5 size-4 shrink-0"
              :class="
                line.extra
                  ? 'text-brand-600 dark:text-brand-300'
                  : 'text-teal-600 dark:text-teal-400'
              "
              aria-hidden="true"
            />
            <span>{{ line.text }}</span>
          </template>
        </li>
      </ul>

      <div
        class="mt-4 flex flex-col items-start border-t border-gray-100 pt-3 dark:border-gray-800"
      >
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
    </div>
  </div>
</template>
