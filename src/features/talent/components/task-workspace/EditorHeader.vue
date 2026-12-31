<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'

import type { TaskDraft } from '../../utils/task-draft'
import TaskKindIcon from './TaskKindIcon.vue'
import TaskStatusBadge from './TaskStatusBadge.vue'
import { iconButtonClass, panelClass } from './ui'

defineProps<{ draft: TaskDraft; kindLabel: string; dirty: boolean; error: string }>()
defineEmits<{ back: [] }>()
</script>

<template>
  <header class="sticky top-18 z-20 shadow-xs p-3 sm:px-4" :class="panelClass">
    <div class="flex flex-wrap items-center gap-3">
      <button
        type="button"
        :class="iconButtonClass"
        aria-label="Kembali ke daftar"
        data-testid="editor-back"
        @click="$emit('back')"
      >
        <ArrowLeft class="size-5" aria-hidden="true" />
      </button>
      <TaskKindIcon :kind="draft.kind" />
      <div class="min-w-0 flex-1">
        <p class="truncate font-semibold text-gray-950 dark:text-white">
          {{ draft.title || `${kindLabel} baru` }}
        </p>
        <p class="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
          <TaskStatusBadge v-if="draft.id" :task="draft" />
          <span aria-live="polite">
            {{ dirty ? 'Ada perubahan belum disimpan' : draft.id ? 'Tersimpan' : 'Belum dibuat' }}
          </span>
        </p>
      </div>
      <slot name="tabs" />
      <div class="flex flex-wrap items-center gap-2">
        <slot name="actions" />
      </div>
    </div>
    <p
      v-if="error"
      role="alert"
      class="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
    >
      {{ error }}
    </p>
  </header>
</template>
