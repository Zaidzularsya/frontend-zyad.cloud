<script setup lang="ts">
import { computed } from 'vue'

import type { BatchTask } from '../../types'
import { taskLifecycle } from '../../utils/questionnaire'

const props = defineProps<{ task: Pick<BatchTask, 'is_published' | 'config'> }>()

const META = {
  draft: {
    label: 'Draf',
    tone: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  },
  active: {
    label: 'Aktif',
    tone: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  },
  closed: {
    label: 'Ditutup',
    tone: 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100',
  },
}
const meta = computed(() => META[taskLifecycle(props.task)])
</script>

<template>
  <span class="rounded-md px-2 py-0.5 text-xs font-semibold" :class="meta.tone">
    {{ meta.label }}
  </span>
</template>
