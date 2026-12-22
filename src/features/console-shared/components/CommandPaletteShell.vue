<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'

import BaseModal from '@/components/ui/BaseModal.vue'

export interface PaletteItem {
  key: string
  label: string
  hint?: string
  go: () => unknown
}

export interface PaletteGroup {
  id: string
  title: string
  items: PaletteItem[]
  loading?: boolean
  error?: string
}

const props = defineProps<{
  open: boolean
  term: string
  placeholder: string
  emptyHint: string
  groups: PaletteGroup[]
}>()

const emit = defineEmits<{
  'update:term': [value: string]
  close: []
  select: [item: PaletteItem]
}>()

const activeIndex = ref(0)
const inputRef = ref<HTMLInputElement | null>(null)

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) return
    activeIndex.value = 0
    await nextTick()
    inputRef.value?.focus()
  },
)

const flatItems = computed(() => props.groups.flatMap((g) => g.items))
watch(flatItems, () => {
  if (activeIndex.value >= flatItems.value.length) activeIndex.value = 0
})

const optionId = (key: string) => `palette-opt-${key}`
const activeDescendant = computed(() => {
  const item = flatItems.value[activeIndex.value]
  return item ? optionId(item.key) : undefined
})
const hasTerm = computed(() => props.term.trim().length > 0)
const isAnyLoading = computed(() => props.groups.some((g) => g.loading))
const hasVisibleResults = computed(() =>
  props.groups.some((g) => g.items.length > 0 || g.error || g.loading),
)

function onInput(event: Event) {
  emit('update:term', (event.target as HTMLInputElement).value)
}

function select(item: PaletteItem) {
  emit('select', item)
}

function onKeydown(event: KeyboardEvent) {
  const count = flatItems.value.length
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (count) activeIndex.value = (activeIndex.value + 1) % count
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    if (count) activeIndex.value = (activeIndex.value - 1 + count) % count
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const item = flatItems.value[activeIndex.value]
    if (item) select(item)
  }
}
</script>

<template>
  <BaseModal :open="open" title="Pencarian cepat" width-class="max-w-xl" @close="$emit('close')">
    <input
      ref="inputRef"
      :value="term"
      type="text"
      role="combobox"
      :aria-label="placeholder"
      aria-controls="palette-listbox"
      aria-expanded="true"
      :aria-activedescendant="activeDescendant"
      :placeholder="placeholder"
      class="w-full rounded-lg border bg-gray-50 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:bg-gray-900"
      @input="onInput"
      @keydown="onKeydown"
    />

    <p v-if="!hasTerm" class="mt-4 text-sm text-gray-500 dark:text-gray-400">
      {{ emptyHint }}
    </p>
    <p
      v-else-if="!hasVisibleResults && !isAnyLoading"
      class="mt-4 text-sm text-gray-500 dark:text-gray-400"
    >
      Tidak ada hasil
    </p>

    <div
      id="palette-listbox"
      role="listbox"
      aria-label="Hasil pencarian"
      class="mt-3 max-h-96 overflow-y-auto"
    >
      <section v-for="group in groups" :key="group.id" class="mb-3 last:mb-0">
        <template v-if="group.items.length || group.error || group.loading">
          <h4
            class="px-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
          >
            {{ group.title }}
          </h4>
          <p
            v-if="group.loading && !group.items.length"
            class="px-2 py-2 text-xs text-gray-500"
            aria-busy="true"
          >
            Mencari {{ group.title.toLowerCase() }}...
          </p>
          <p
            v-else-if="group.error"
            class="px-2 py-2 text-sm text-red-600 dark:text-red-400"
            role="alert"
          >
            {{ group.error }}
          </p>
          <div
            v-for="item in group.items"
            :id="optionId(item.key)"
            :key="item.key"
            role="option"
            :aria-selected="flatItems[activeIndex]?.key === item.key"
            class="flex cursor-pointer items-center justify-between rounded-lg px-2 py-2 text-sm"
            :class="
              flatItems[activeIndex]?.key === item.key
                ? 'bg-brand-50 text-brand-700 dark:bg-gray-800 dark:text-brand-300'
                : 'hover:bg-gray-50 dark:hover:bg-gray-800'
            "
            @click="select(item)"
            @mousemove="activeIndex = flatItems.findIndex((i) => i.key === item.key)"
          >
            <span class="truncate font-medium">{{ item.label }}</span>
            <span v-if="item.hint" class="ml-3 truncate text-xs text-gray-500 dark:text-gray-400">
              {{ item.hint }}
            </span>
          </div>
        </template>
      </section>
    </div>
  </BaseModal>
</template>
