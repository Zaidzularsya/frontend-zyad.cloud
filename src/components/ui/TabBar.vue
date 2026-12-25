<script setup lang="ts">
import { nextTick, ref } from 'vue'

const props = defineProps<{
  tabs: { key: string; label: string }[]
  modelValue: string
  idPrefix: string
}>()
const emit = defineEmits<{ 'update:modelValue': [key: string] }>()

const buttons = ref<HTMLButtonElement[]>([])

function select(key: string) {
  emit('update:modelValue', key)
}

function onKeydown(event: KeyboardEvent, index: number) {
  const last = props.tabs.length - 1
  let next: number
  if (event.key === 'ArrowRight') next = index === last ? 0 : index + 1
  else if (event.key === 'ArrowLeft') next = index === 0 ? last : index - 1
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = last
  else return
  event.preventDefault()
  select(props.tabs[next]!.key)
  void nextTick(() => buttons.value[next]?.focus())
}
</script>

<template>
  <div
    role="tablist"
    class="flex gap-1 overflow-x-auto overflow-y-hidden pb-px border-b border-gray-200 dark:border-gray-800"
  >
    <button
      v-for="(tab, index) in tabs"
      :id="`${idPrefix}-tab-${tab.key}`"
      :key="tab.key"
      :ref="(el) => (buttons[index] = el as HTMLButtonElement)"
      type="button"
      role="tab"
      :aria-selected="modelValue === tab.key ? 'true' : 'false'"
      :aria-controls="`${idPrefix}-panel-${tab.key}`"
      :tabindex="modelValue === tab.key ? 0 : -1"
      class="-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
      :class="
        modelValue === tab.key
          ? 'border-brand-500 text-brand-600 dark:text-brand-400'
          : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'
      "
      @click="select(tab.key)"
      @keydown="onKeydown($event, index)"
    >
      {{ tab.label }}
    </button>
  </div>
</template>
