<script setup lang="ts">
import { ClipboardList, FileText, ListChecks } from 'lucide-vue-next'

import type { BatchTaskKind } from '../../types'

defineProps<{ kind: BatchTaskKind }>()

const ICONS = {
  assignment: ClipboardList,
  project_requirement: FileText,
  questionnaire: ListChecks,
}
const TONES = {
  assignment: 'bg-sky-100 text-[#0369A1] dark:bg-sky-950 dark:text-sky-200',
  project_requirement: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200',
  questionnaire: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
}
</script>

<template>
  <span class="grid size-9 shrink-0 place-items-center rounded-lg" :class="TONES[kind]">
    <component :is="ICONS[kind]" class="size-4.5" aria-hidden="true" />
  </span>
</template>
