<script setup lang="ts">
// Menyunting teks per baris sebagai daftar. Backend menyimpannya sebagai satu string.
import { nextTick, ref } from 'vue'
import { Plus, X } from 'lucide-vue-next'

import { fieldClass, iconButtonClass } from './ui'

const props = defineProps<{
  label: string
  itemLabel: string
  placeholder: string
  max: number
  parse: (raw: string) => string[]
}>()
const model = defineModel<string>({ required: true })

const rows = ref(props.parse(model.value))
const list = ref<HTMLElement | null>(null)

function commit() {
  model.value = rows.value
    // Titik koma dibaca sebagai pemisah item, jadi jangan sampai ikut tersimpan.
    .map((row) => row.replace(/;\s*/g, ', ').trim())
    .filter(Boolean)
    .join('\n')
}

async function add(after = rows.value.length - 1) {
  if (rows.value.length >= props.max) return
  rows.value.splice(after + 1, 0, '')
  await nextTick()
  list.value?.querySelectorAll('input')[after + 1]?.focus()
}

function remove(index: number) {
  rows.value.splice(index, 1)
  commit()
}
</script>

<template>
  <div>
    <ol ref="list" class="space-y-2" :aria-label="label">
      <li v-for="(_, i) in rows" :key="i" class="flex items-center gap-2">
        <span class="w-5 shrink-0 text-right text-sm text-gray-600 tabular-nums dark:text-gray-300">
          {{ i + 1 }}
        </span>
        <input
          v-model="rows[i]"
          type="text"
          :aria-label="`${itemLabel} ${i + 1}`"
          :placeholder="placeholder"
          :class="[fieldClass, 'h-10']"
          @input="commit"
          @keydown.enter.prevent="add(i)"
        />
        <button
          type="button"
          :class="iconButtonClass"
          :aria-label="`Hapus ${itemLabel.toLowerCase()} ${i + 1}`"
          @click="remove(i)"
        >
          <X class="size-4" aria-hidden="true" />
        </button>
      </li>
    </ol>
    <button
      v-if="rows.length < max"
      type="button"
      class="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-[#0369A1] hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950/50"
      @click="add()"
    >
      <Plus class="size-4" aria-hidden="true" />
      Tambah {{ itemLabel.toLowerCase() }}
    </button>
  </div>
</template>
