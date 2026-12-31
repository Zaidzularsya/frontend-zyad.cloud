<script setup lang="ts">
import { computed, useId } from 'vue'

import { PROGRAM_PHASE_OPTIONS } from '../../constants'
import type { BatchTask } from '../../types'
import { type TaskDraft, weightByRole, weightStatus } from '../../utils/task-draft'
import { fieldClass, labelClass } from './ui'

const props = defineProps<{ tasks: BatchTask[] }>()
const draft = defineModel<TaskDraft>({ required: true })

const id = useId()
const phases = computed(() => [...new Set(props.tasks.map((t) => t.stage_label).filter(Boolean))])
const impact = computed(() => {
  const next = weightByRole([
    ...props.tasks.filter((t) => t.id !== draft.value.id),
    {
      role_scope: draft.value.role_scope,
      weight_percent: Number(draft.value.weight_percent) || 0,
    },
  ])
  const scope = draft.value.role_scope
  return next.filter((r) => scope === 'all' || r.scope === 'all' || r.scope === scope)
})
</script>

<template>
  <div class="space-y-4">
    <div class="space-y-1.5">
      <label :for="`${id}-phase`" :class="labelClass">Bagian program</label>
      <select :id="`${id}-phase`" v-model="draft.phase" :class="[fieldClass, 'h-10']">
        <option v-for="p in PROGRAM_PHASE_OPTIONS" :key="p.value" :value="p.value">
          {{ p.label }}
        </option>
      </select>
      <p class="text-xs text-gray-600 dark:text-gray-300">
        {{ PROGRAM_PHASE_OPTIONS.find((p) => p.value === draft.phase)?.taskHint }}
      </p>
    </div>
    <div class="space-y-1.5">
      <label :for="`${id}-stage`" :class="labelClass">Label minggu</label>
      <input
        :id="`${id}-stage`"
        v-model="draft.stage_label"
        :list="`${id}-phases`"
        maxlength="80"
        placeholder="Contoh: Minggu 1-2"
        :class="[fieldClass, 'h-10']"
      />
      <datalist :id="`${id}-phases`">
        <option v-for="p in phases" :key="p" :value="p" />
      </datalist>
    </div>
    <div class="space-y-1.5">
      <label :for="`${id}-role`" :class="labelClass">Target peran</label>
      <select :id="`${id}-role`" v-model="draft.role_scope" :class="[fieldClass, 'h-10']">
        <option value="all">Semua peran</option>
        <option value="solution_engineer">Solution Engineer</option>
        <option value="qa">QA</option>
      </select>
    </div>
    <div class="space-y-1.5">
      <label :for="`${id}-due`" :class="labelClass">Tenggat</label>
      <input :id="`${id}-due`" v-model="draft.due_date" type="date" :class="[fieldClass, 'h-10']" />
      <p class="text-xs text-gray-600 dark:text-gray-300">Sampai pukul 23.59 WIB.</p>
    </div>
    <div class="space-y-1.5">
      <label :for="`${id}-weight`" :class="labelClass">Bobot (%)</label>
      <input
        :id="`${id}-weight`"
        v-model.number="draft.weight_percent"
        type="number"
        min="0"
        max="100"
        :class="[fieldClass, 'h-10 tabular-nums']"
      />
      <p
        v-for="r in impact"
        :key="r.scope"
        class="text-xs tabular-nums"
        :class="
          r.total > 100
            ? 'font-semibold text-rose-700 dark:text-rose-300'
            : 'text-gray-600 dark:text-gray-300'
        "
      >
        {{ r.label }}: total {{ r.total }}%. {{ weightStatus(r.total) }}.
      </p>
    </div>
  </div>
</template>
