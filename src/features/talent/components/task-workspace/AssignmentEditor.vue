<script setup lang="ts">
import { useToast } from '@/components/ui/toast'

import { useTaskEditor } from '../../composables/useTaskEditor'
import type { BatchTask } from '../../types'
import type { TaskDraft } from '../../utils/task-draft'
import { MAX_QA_ITEMS, splitDeliverableItems, splitQaCriteriaItems } from '../../utils/task-helpers'
import EditorHeader from './EditorHeader.vue'
import LineListEditor from './LineListEditor.vue'
import PublishActions from './PublishActions.vue'
import TaskMetaFields from './TaskMetaFields.vue'
import { fieldClass, labelClass, mutedClass, panelClass } from './ui'

const props = defineProps<{ batchId: string; initial: TaskDraft; tasks: BatchTask[] }>()
defineEmits<{ back: [] }>()

const { draft, dirty, saving, error, save } = useTaskEditor(props.batchId, props.initial)
const toast = useToast()
defineExpose({ dirty, draft })

async function submit(is_published: boolean) {
  if (await save({ is_published })) {
    toast.success(is_published ? 'Tugas tayang untuk peserta.' : 'Draf tugas tersimpan.')
  }
}
</script>

<template>
  <div class="space-y-4" data-testid="assignment-editor">
    <EditorHeader
      :draft="draft"
      kind-label="Tugas praktik"
      :dirty="dirty"
      :error="error"
      @back="$emit('back')"
    >
      <template #actions>
        <PublishActions
          :published="draft.is_published"
          :saving="saving"
          :dirty="dirty"
          :is-new="!draft.id"
          @save="submit"
        />
      </template>
    </EditorHeader>

    <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div class="space-y-7 p-5 sm:p-6" :class="panelClass">
        <div class="space-y-1.5">
          <label for="assignment-title" :class="labelClass">Judul tugas</label>
          <input
            id="assignment-title"
            v-model="draft.title"
            maxlength="200"
            placeholder="Apa yang dibuat peserta?"
            :class="[fieldClass, 'h-11 text-base font-semibold']"
          />
        </div>
        <div class="space-y-1.5">
          <label for="assignment-brief" :class="labelClass">Brief</label>
          <p :class="mutedClass">Situasi, ruang lingkup, dan batas pengerjaan.</p>
          <textarea
            id="assignment-brief"
            v-model="draft.description"
            rows="9"
            maxlength="4000"
            :class="[fieldClass, 'py-2.5 leading-relaxed']"
          />
        </div>
        <div class="grid grid-cols-1 gap-7 2xl:grid-cols-2">
          <section class="space-y-2">
            <h3 :class="labelClass">Yang dikumpulkan</h3>
            <LineListEditor
              v-model="draft.deliverable"
              label="Daftar output"
              item-label="Output"
              placeholder="Tautan repositori"
              :max="8"
              :parse="(raw) => splitDeliverableItems(raw).map((d) => d.text)"
            />
          </section>
          <section class="space-y-2">
            <h3 :class="labelClass">Kriteria penilaian</h3>
            <LineListEditor
              v-model="draft.qa_criteria"
              label="Daftar kriteria"
              item-label="Kriteria"
              placeholder="Hal yang bisa diperiksa: ya atau tidak"
              :max="MAX_QA_ITEMS"
              :parse="splitQaCriteriaItems"
            />
          </section>
        </div>
      </div>
      <aside class="p-5 xl:sticky xl:top-44" :class="panelClass">
        <TaskMetaFields :model-value="draft" :tasks="tasks" />
      </aside>
    </div>
  </div>
</template>
