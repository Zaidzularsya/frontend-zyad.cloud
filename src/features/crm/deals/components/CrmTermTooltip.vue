<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { HelpCircle } from 'lucide-vue-next'

import { CRM_GLOSSARY, type CrmTermKey } from '@/features/crm/deals/utils/pipeline-ux'

const props = defineProps<{
  term: CrmTermKey
  align?: 'left' | 'right'
}>()

const open = ref(false)
const wrapperRef = ref<HTMLElement | null>(null)
const def = computed(() => CRM_GLOSSARY[props.term])

function close() {
  open.value = false
}

function onDocClick(event: MouseEvent) {
  if (!open.value) return
  if (wrapperRef.value?.contains(event.target as Node)) return
  close()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) close()
}

document.addEventListener('click', onDocClick)
document.addEventListener('keydown', onKeydown)

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <span ref="wrapperRef" class="relative inline-flex items-center">
    <button
      type="button"
      class="inline-flex size-5 items-center justify-center rounded-full text-gray-500 outline-none transition-colors hover:bg-gray-100 hover:text-gray-800 focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
      :aria-label="`Penjelasan istilah ${def.title}`"
      :aria-expanded="open"
      @click.stop="open = !open"
    >
      <HelpCircle class="size-3.5" aria-hidden="true" />
    </button>

    <div
      v-if="open"
      role="tooltip"
      class="absolute top-full z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-gray-200 bg-white p-3.5 text-left text-xs shadow-lg dark:border-gray-700 dark:bg-gray-900"
      :class="align === 'right' ? 'right-0' : 'left-0'"
    >
      <p class="font-semibold text-gray-900 dark:text-gray-100">{{ def.title }}</p>
      <p class="mt-1 leading-relaxed text-gray-600 dark:text-gray-300">{{ def.summary }}</p>
      <p
        class="mt-2 rounded-lg bg-gray-50 px-2.5 py-1.5 text-[11px] text-gray-600 dark:bg-gray-800/80 dark:text-gray-300"
      >
        {{ def.example }}
      </p>
    </div>
  </span>
</template>
