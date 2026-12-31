<script setup lang="ts">
import { computed } from 'vue'

import type { BatchTask } from '../../types'
import { isAutoScored, totalPoints } from '../../utils/questionnaire'
import type { TaskDraft } from '../../utils/task-draft'
import TaskMetaFields from './TaskMetaFields.vue'
import { labelClass } from './ui'

defineProps<{ tasks: BatchTask[] }>()
const draft = defineModel<TaskDraft>({ required: true })

const SCORING = [
  { value: 'none', label: 'Tanpa nilai', hint: 'Untuk survei dan umpan balik.' },
  { value: 'auto', label: 'Otomatis', hint: 'Soal pilihan dinilai saat dikirim, lalu final.' },
  { value: 'manual', label: 'Ditinjau mentor', hint: 'Mentor memberi poin per soal.' },
] as const
const LAYOUTS = [
  { value: 'scroll', label: 'Satu halaman' },
  { value: 'step', label: 'Per bagian' },
] as const

const mode = computed(() => draft.value.config.scoring_mode ?? 'none')
const points = computed(() => totalPoints(draft.value.questions, mode.value))
const scoredCount = computed(
  () =>
    draft.value.questions.filter((q) =>
      mode.value === 'auto' ? isAutoScored(q) : (q.points ?? 0) > 0,
    ).length,
)
</script>

<template>
  <div class="space-y-6">
    <fieldset class="space-y-1">
      <legend :class="labelClass">Penilaian</legend>
      <label
        v-for="s in SCORING"
        :key="s.value"
        class="flex cursor-pointer items-start gap-2.5 rounded-lg py-2 text-sm"
      >
        <input
          v-model="draft.config.scoring_mode"
          type="radio"
          name="scoring-mode"
          :value="s.value"
          class="mt-0.5 size-4 accent-[#0369A1]"
        />
        <span>
          <span class="font-semibold text-gray-950 dark:text-white">{{ s.label }}</span>
          <span class="block text-gray-600 dark:text-gray-300">{{ s.hint }}</span>
        </span>
      </label>
      <p v-if="mode !== 'none'" class="text-sm text-gray-700 tabular-nums dark:text-gray-200">
        {{ scoredCount }} soal berpoin, total {{ points }} poin. Nilai akhir dikonversi ke 0 sampai
        100.
      </p>
    </fieldset>
    <fieldset class="space-y-1">
      <legend :class="labelClass">Tampilan peserta</legend>
      <label
        v-for="l in LAYOUTS"
        :key="l.value"
        class="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-semibold"
      >
        <input
          v-model="draft.config.layout"
          type="radio"
          name="layout-mode"
          :value="l.value"
          class="size-4 accent-[#0369A1]"
        />
        {{ l.label }}
      </label>
    </fieldset>
    <div class="border-t border-gray-200 pt-5 dark:border-gray-800">
      <TaskMetaFields :model-value="draft" :tasks="tasks" />
    </div>
  </div>
</template>
