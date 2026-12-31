<script setup lang="ts">
import { computed } from 'vue'
import { Check } from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'

import { useTaskEditor } from '../../composables/useTaskEditor'
import type { BatchTask } from '../../types'
import type { TaskDraft } from '../../utils/task-draft'
import { MAX_QA_ITEMS, splitDeliverableItems, splitQaCriteriaItems } from '../../utils/task-helpers'
import EditorHeader from './EditorHeader.vue'
import LineListEditor from './LineListEditor.vue'
import PublishActions from './PublishActions.vue'
import TaskMetaFields from './TaskMetaFields.vue'
import { fieldClass, mutedClass, panelClass } from './ui'

const props = defineProps<{ batchId: string; initial: TaskDraft; tasks: BatchTask[] }>()
defineEmits<{ back: [] }>()

const { draft, dirty, saving, error, save } = useTaskEditor(props.batchId, props.initial)
const toast = useToast()
defineExpose({ dirty, draft })

const outline = computed(() => [
  { id: 'problem', label: 'Konteks masalah', done: Boolean(draft.description.trim()) },
  { id: 'constraints', label: 'Batasan teknis', done: Boolean(draft.config.constraints?.trim()) },
  { id: 'architecture', label: 'Arsitektur', done: Boolean(draft.config.architecture?.trim()) },
  { id: 'deliverables', label: 'Deliverable', done: Boolean(draft.deliverable) },
  { id: 'acceptance', label: 'Gerbang QA', done: Boolean(draft.qa_criteria) },
])

function goTo(id: string) {
  document.getElementById(`spec-${id}`)?.scrollIntoView({ block: 'start' })
}

async function submit(is_published: boolean) {
  if (await save({ is_published })) {
    toast.success(is_published ? 'Requirement tayang untuk peserta.' : 'Draf spec tersimpan.')
  }
}
const h3 = 'text-base font-bold text-gray-950 dark:text-white'
</script>

<template>
  <div class="space-y-4" data-testid="spec-editor">
    <EditorHeader
      :draft="draft"
      kind-label="Requirement proyek"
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

    <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-[13rem_minmax(0,1fr)_20rem]">
      <nav class="p-3 xl:sticky xl:top-44" :class="panelClass" aria-label="Isi dokumen">
        <ul class="flex gap-1 relative overflow-x-auto xl:block">
          <li v-for="item in outline" :key="item.id">
            <button
              type="button"
              class="flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-left text-sm whitespace-nowrap text-gray-800 hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-gray-800"
              @click="goTo(item.id)"
            >
              <span
                class="grid size-5 shrink-0 place-items-center rounded-full border"
                :class="
                  item.done
                    ? 'border-teal-700 bg-teal-700 text-white'
                    : 'border-gray-400 dark:border-gray-500'
                "
              >
                <Check v-if="item.done" class="size-3" aria-hidden="true" />
              </span>
              {{ item.label }}
              <span class="sr-only">{{ item.done ? '(terisi)' : '(kosong)' }}</span>
            </button>
          </li>
        </ul>
      </nav>

      <article
        class="divide-y divide-gray-200 px-5 sm:px-8 dark:divide-gray-800 [&>section]:scroll-mt-44 [&>section]:space-y-3 [&>section]:py-7"
        :class="panelClass"
      >
        <section>
          <label for="spec-title" class="sr-only">Judul proyek</label>
          <input
            id="spec-title"
            v-model="draft.title"
            maxlength="200"
            placeholder="Judul proyek"
            class="w-full bg-transparent text-2xl font-bold text-gray-950 placeholder:text-gray-500 focus:outline-none dark:text-white dark:placeholder:text-gray-400"
          />
        </section>
        <section id="spec-problem">
          <h3 :class="h3">Konteks masalah</h3>
          <p :class="mutedClass">Siapa penggunanya, apa yang terjadi hari ini, dan akibatnya.</p>
          <textarea
            v-model="draft.description"
            aria-label="Konteks masalah"
            rows="7"
            maxlength="4000"
            :class="[fieldClass, 'py-2.5 leading-relaxed']"
          />
        </section>
        <section id="spec-constraints">
          <h3 :class="h3">Batasan teknis</h3>
          <p :class="mutedClass">Stack, versi, keamanan data, dan hal yang tidak boleh dipakai.</p>
          <textarea
            v-model="draft.config.constraints"
            aria-label="Batasan teknis"
            rows="5"
            maxlength="4000"
            :class="[fieldClass, 'py-2.5 leading-relaxed']"
          />
        </section>
        <section id="spec-architecture">
          <h3 :class="h3">Arsitektur</h3>
          <p :class="mutedClass">Komponen, aliran data, dan integrasi yang diharapkan.</p>
          <textarea
            v-model="draft.config.architecture"
            aria-label="Arsitektur"
            rows="5"
            maxlength="4000"
            :class="[fieldClass, 'py-2.5 leading-relaxed']"
          />
        </section>
        <section id="spec-deliverables">
          <h3 :class="h3">Deliverable</h3>
          <LineListEditor
            v-model="draft.deliverable"
            label="Daftar deliverable"
            item-label="Deliverable"
            placeholder="Dokumen arsitektur"
            :max="8"
            :parse="(raw) => splitDeliverableItems(raw).map((d) => d.text)"
          />
        </section>
        <section id="spec-acceptance">
          <h3 :class="h3">Gerbang QA</h3>
          <p :class="mutedClass">Proyek diterima bila semua kriteria ini terpenuhi.</p>
          <LineListEditor
            v-model="draft.qa_criteria"
            label="Daftar kriteria penerimaan"
            item-label="Kriteria"
            placeholder="Login gagal lima kali mengunci akun"
            :max="MAX_QA_ITEMS"
            :parse="splitQaCriteriaItems"
          />
        </section>
      </article>

      <aside class="p-5 xl:sticky xl:top-44" :class="panelClass">
        <TaskMetaFields :model-value="draft" :tasks="tasks" />
      </aside>
    </div>
  </div>
</template>
