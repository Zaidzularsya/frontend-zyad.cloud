<script setup lang="ts">
// Menjawab: apakah bobot tiap peran sudah pas 100%, dan tugas mana yang memakannya?
import { computed } from 'vue'

import type { BatchTask } from '../../types'
import { weightByRole, weightStatus } from '../../utils/task-draft'

const props = defineProps<{ tasks: BatchTask[]; selectedId: string }>()
defineEmits<{ select: [taskId: string] }>()

const TONES = {
  assignment: 'bg-[#0284C7]',
  project_requirement: 'bg-teal-700',
  questionnaire: 'bg-slate-600 dark:bg-slate-400',
}
const rows = computed(() =>
  weightByRole(props.tasks).map((role) => ({
    ...role,
    scale: Math.max(100, role.total),
    tasks: props.tasks.filter(
      (t) => t.weight_percent > 0 && (t.role_scope === 'all' || t.role_scope === role.scope),
    ),
  })),
)
</script>

<template>
  <div class="space-y-4" data-testid="weight-budget">
    <div v-for="row in rows" :key="row.scope">
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span class="font-semibold text-gray-950 dark:text-white">Bobot: {{ row.label }}</span>
        <span class="tabular-nums">
          <strong class="text-gray-950 dark:text-white">{{ row.total }}%</strong>
          <span
            class="ml-2 font-semibold"
            :class="
              row.total > 100
                ? 'text-rose-700 dark:text-rose-300'
                : row.total === 100
                  ? 'text-emerald-800 dark:text-emerald-300'
                  : 'text-gray-600 dark:text-gray-300'
            "
          >
            {{ weightStatus(row.total) }}
          </span>
        </span>
      </div>
      <div class="relative mt-2">
        <div class="flex h-5 gap-0.5 overflow-hidden rounded-md bg-gray-200 dark:bg-gray-800">
          <button
            v-for="t in row.tasks"
            :key="t.id"
            type="button"
            class="h-full min-w-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
            :class="[TONES[t.kind], t.id === selectedId ? '' : 'opacity-75 hover:opacity-100']"
            :style="{ width: `${(t.weight_percent / row.scale) * 100}%` }"
            :title="`${t.title}: ${t.weight_percent}%`"
            :aria-label="`${t.title}, bobot ${t.weight_percent}%`"
            @click="$emit('select', t.id)"
          />
        </div>
        <div
          v-if="row.total > 100"
          class="pointer-events-none absolute -inset-y-1 w-0.5 bg-rose-700 dark:bg-rose-300"
          :style="{ left: `${(100 / row.scale) * 100}%` }"
          aria-hidden="true"
        />
      </div>
    </div>
    <ul class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600 dark:text-gray-300">
      <li class="flex items-center gap-1.5">
        <span class="size-2.5 rounded-sm" :class="TONES.assignment" />Tugas praktik
      </li>
      <li class="flex items-center gap-1.5">
        <span class="size-2.5 rounded-sm" :class="TONES.project_requirement" />Requirement proyek
      </li>
      <li class="flex items-center gap-1.5">
        <span class="size-2.5 rounded-sm" :class="TONES.questionnaire" />Kuesioner
      </li>
    </ul>
  </div>
</template>
