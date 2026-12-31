<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowLeft, Check, Copy, Eye, PencilLine, Trash2, Users } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'

import type { BatchTask, TaskProgress } from '../../types'
import { formatDateShortWib } from '../../utils/format'
import { groupBySection, questionTypeLabel, totalPoints } from '../../utils/questionnaire'
import {
  kindMeta,
  roleLabel,
  splitDeliverableItems,
  splitQaCriteriaItems,
} from '../../utils/task-helpers'
import QuestionTypeIcon from './QuestionTypeIcon.vue'
import ResponsesPanel from './ResponsesPanel.vue'
import TaskStatusBadge from './TaskStatusBadge.vue'
import { iconButtonClass, mutedClass, panelClass, segmentClass, segmentGroupClass } from './ui'

const props = defineProps<{
  task: BatchTask
  progress: TaskProgress | null
  batchId: string
  canManage: boolean
}>()
defineEmits<{
  back: []
  edit: []
  preview: []
  responses: []
  duplicate: []
  remove: []
}>()

const tab = ref<'content' | 'responses'>('content')
watch(
  () => props.task.id,
  () => (tab.value = 'content'),
)

const isQuiz = computed(() => props.task.kind === 'questionnaire')
const deliverables = computed(() => splitDeliverableItems(props.task.deliverable))
const criteria = computed(() => splitQaCriteriaItems(props.task.qa_criteria))
const sections = computed(() =>
  groupBySection(props.task.questions, props.task.config.sections ?? []),
)
const spec = computed(() =>
  props.task.kind === 'project_requirement'
    ? [
        { title: 'Konteks masalah', body: props.task.description },
        { title: 'Batasan teknis', body: props.task.config.constraints },
        { title: 'Arsitektur', body: props.task.config.architecture },
      ]
    : [{ title: 'Brief', body: props.task.description }],
)
const scoringText = computed(() => {
  const mode = props.task.config.scoring_mode ?? 'none'
  if (mode === 'none') return 'Tanpa nilai'
  const points = totalPoints(props.task.questions, mode)
  return `${mode === 'auto' ? 'Dinilai otomatis' : 'Ditinjau mentor'}, ${points} poin`
})
const sent = computed(() => {
  const p = props.progress
  return p ? p.submitted + p.revision_requested + p.graded : 0
})
const facts = computed(() => [
  { label: 'Target', value: roleLabel(props.task.role_scope) },
  {
    label: 'Tenggat',
    value: props.task.due_at ? formatDateShortWib(props.task.due_at) : 'Belum diatur',
  },
  { label: 'Bobot', value: `${props.task.weight_percent}%` },
  { label: 'Terkumpul', value: `${sent.value}/${props.progress?.target ?? 0}` },
])
const h3 = 'text-sm font-bold text-gray-950 dark:text-white'
</script>

<template>
  <section class="min-w-0" :class="panelClass" data-testid="task-detail-pane">
    <header class="border-b border-gray-200 p-5 sm:px-6 dark:border-gray-800">
      <button
        type="button"
        class="mb-2 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[#0369A1] lg:hidden dark:text-sky-300"
        @click="$emit('back')"
      >
        <ArrowLeft class="size-4" aria-hidden="true" />Daftar tugas
      </button>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0 flex-1 basis-72">
          <p class="flex flex-wrap items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
            {{ [kindMeta(task.kind).label, task.stage_label].filter(Boolean).join(', ') }}
            <TaskStatusBadge :task="task" />
          </p>
          <h2 class="mt-1 text-xl font-bold text-balance text-gray-950 dark:text-white">
            {{ task.title }}
          </h2>
        </div>
        <div v-if="canManage" class="flex items-center gap-1">
          <button
            type="button"
            :class="iconButtonClass"
            aria-label="Duplikat"
            title="Duplikat sebagai draf"
            @click="$emit('duplicate')"
          >
            <Copy class="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            :class="iconButtonClass"
            aria-label="Hapus"
            title="Hapus"
            data-testid="delete-task"
            @click="$emit('remove')"
          >
            <Trash2 class="size-4" aria-hidden="true" />
          </button>
          <BaseButton class="ml-1" data-testid="edit-task" @click="$emit('edit')">
            <PencilLine class="size-4" aria-hidden="true" />
            {{ isQuiz ? 'Buka builder' : 'Sunting' }}
          </BaseButton>
        </div>
      </div>
      <dl class="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <div v-for="f in facts" :key="f.label">
          <dt class="text-xs text-gray-600 dark:text-gray-300">{{ f.label }}</dt>
          <dd class="font-semibold text-gray-950 tabular-nums dark:text-white">{{ f.value }}</dd>
        </div>
      </dl>
      <div v-if="!isQuiz" :class="[segmentGroupClass, 'mt-4']">
        <button
          type="button"
          :aria-pressed="tab === 'content'"
          :class="segmentClass(tab === 'content')"
          @click="tab = 'content'"
        >
          {{ task.kind === 'assignment' ? 'Brief' : 'Dokumen spec' }}
        </button>
        <button
          type="button"
          :aria-pressed="tab === 'responses'"
          :class="segmentClass(tab === 'responses')"
          data-testid="open-responses"
          @click="tab = 'responses'"
        >
          Pengumpulan <span class="tabular-nums">{{ sent }}</span>
        </button>
      </div>
      <div v-else class="mt-4 flex flex-wrap gap-2">
        <BaseButton variant="outline" @click="$emit('preview')">
          <Eye class="size-4" aria-hidden="true" />Pratinjau
        </BaseButton>
        <BaseButton variant="outline" data-testid="open-responses" @click="$emit('responses')">
          <Users class="size-4" aria-hidden="true" />Respons {{ sent }}
        </BaseButton>
      </div>
    </header>

    <div v-if="tab === 'responses' && !isQuiz" class="bg-gray-50 p-4 dark:bg-gray-950">
      <ResponsesPanel :task-id="task.id" :batch-id="batchId" :can-manage="canManage" />
    </div>

    <!-- Kuesioner: daftar soal -->
    <div v-else-if="isQuiz" class="space-y-5 p-5 sm:px-6">
      <p v-if="task.description" class="max-w-prose whitespace-pre-line" :class="mutedClass">
        {{ task.description }}
      </p>
      <p class="text-sm font-semibold text-gray-950 tabular-nums dark:text-white">
        {{ task.questions.length }} soal. {{ scoringText }}.
      </p>
      <div v-for="g in sections" :key="g.section.id">
        <h3 v-if="g.section.title" :class="h3">{{ g.section.title }}</h3>
        <ol class="mt-1 divide-y divide-gray-200 dark:divide-gray-800">
          <li v-for="q in g.questions" :key="q.id" class="flex items-center gap-3 py-2.5 text-sm">
            <span class="text-gray-600 dark:text-gray-300" :title="questionTypeLabel(q.type)">
              <QuestionTypeIcon :type="q.type" />
              <span class="sr-only">{{ questionTypeLabel(q.type) }}</span>
            </span>
            <span class="min-w-0 flex-1 text-gray-900 dark:text-gray-100">
              {{ q.question || 'Pertanyaan belum diisi' }}
            </span>
            <span v-if="q.show_if" class="shrink-0 text-xs text-gray-600 dark:text-gray-300">
              Bersyarat
            </span>
          </li>
        </ol>
      </div>
      <p v-if="task.questions.length === 0" :class="mutedClass">
        Belum ada soal. Buka builder untuk menambahkannya.
      </p>
    </div>

    <!-- Tugas praktik dan spec proyek -->
    <div v-else class="grid grid-cols-1 gap-8 p-5 sm:px-6 2xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div class="max-w-prose space-y-6">
        <div v-for="part in spec" :key="part.title">
          <h3 :class="h3">{{ part.title }}</h3>
          <p
            class="mt-1.5 text-sm leading-relaxed whitespace-pre-line"
            :class="
              part.body ? 'text-gray-800 dark:text-gray-100' : 'text-gray-600 dark:text-gray-300'
            "
          >
            {{ part.body || 'Belum diisi.' }}
          </p>
        </div>
      </div>
      <div class="space-y-6">
        <div>
          <h3 :class="h3">Yang dikumpulkan</h3>
          <ul v-if="deliverables.length > 0" class="mt-2 flex flex-wrap gap-1.5">
            <li
              v-for="(d, i) in deliverables"
              :key="i"
              class="rounded-md border border-gray-300 px-2 py-1 text-sm text-gray-800 dark:border-gray-700 dark:text-gray-100"
            >
              {{ d.text }}
            </li>
          </ul>
          <p v-else class="mt-1.5" :class="mutedClass">Belum diisi.</p>
        </div>
        <div>
          <h3 :class="h3">
            {{ task.kind === 'assignment' ? 'Kriteria penilaian' : 'Gerbang QA' }}
          </h3>
          <ul v-if="criteria.length > 0" class="mt-2 space-y-2">
            <li v-for="(c, i) in criteria" :key="i" class="flex gap-2 text-sm">
              <Check
                class="mt-0.5 size-4 shrink-0 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <span class="text-gray-800 dark:text-gray-100">{{ c }}</span>
            </li>
          </ul>
          <p v-else class="mt-1.5" :class="mutedClass">Belum diisi.</p>
        </div>
      </div>
    </div>
  </section>
</template>
