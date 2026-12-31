<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { Plus } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useToast } from '@/components/ui/toast'
import { useConfirm } from '@/components/ui/useConfirm'

import { useDeleteAdminBatchTaskMutation } from '../../api/talent.queries'
import type { BatchTask, BatchTaskKind, TaskProgress } from '../../types'
import { apiErrorMessage } from '../../utils/api-error'
import { groupByPhase, taskLifecycle } from '../../utils/questionnaire'
import { draftFromTask, duplicateDraft, emptyDraft, type TaskDraft } from '../../utils/task-draft'
import { deadlineMeta, kindMeta, splitQaCriteriaItems } from '../../utils/task-helpers'
import AssignmentEditor from './AssignmentEditor.vue'
import ProjectSpecEditor from './ProjectSpecEditor.vue'
import QuestionnaireWorkspace from './QuestionnaireWorkspace.vue'
import TaskDetailPane from './TaskDetailPane.vue'
import TaskKindIcon from './TaskKindIcon.vue'
import TaskStatusBadge from './TaskStatusBadge.vue'
import { fieldClass, mutedClass, panelClass, segmentClass, segmentGroupClass } from './ui'
import WeightBudget from './WeightBudget.vue'

const props = defineProps<{
  batchId: string
  tasks: BatchTask[]
  progress: TaskProgress[]
  canManage: boolean
}>()

const toast = useToast()
const { dialog, ask, answer } = useConfirm()
const deleteMutation = useDeleteAdminBatchTaskMutation()

const KINDS: { kind: BatchTaskKind; label: string; create: string }[] = [
  { kind: 'assignment', label: 'Tugas praktik', create: 'Tugas' },
  { kind: 'project_requirement', label: 'Requirement proyek', create: 'Requirement' },
  { kind: 'questionnaire', label: 'Kuesioner', create: 'Kuesioner' },
]

const kindFilter = ref<'' | BatchTaskKind>('')
const grouping = ref<'phase' | 'kind'>('phase')
const search = ref('')
const selectedId = ref('')
/** Di layar sempit hanya daftar atau detail yang tampil. */
const detailOpen = ref(false)

const progressById = computed(() => new Map(props.progress.map((p) => [p.task_id, p])))
const filtered = computed(() => {
  const term = search.value.trim().toLowerCase()
  return props.tasks.filter(
    (t) =>
      (!kindFilter.value || t.kind === kindFilter.value) &&
      (!term || `${t.title} ${t.stage_label}`.toLowerCase().includes(term)),
  )
})
const groups = computed(() =>
  grouping.value === 'phase'
    ? groupByPhase(filtered.value)
    : KINDS.map((k) => {
        const tasks = filtered.value.filter((t) => t.kind === k.kind)
        return {
          key: k.kind,
          label: k.label,
          tasks,
          weight: tasks.reduce((n, t) => n + t.weight_percent, 0),
        }
      }).filter((g) => g.tasks.length > 0),
)
const selected = computed(
  () => filtered.value.find((t) => t.id === selectedId.value) ?? groups.value[0]?.tasks[0] ?? null,
)

const waiting = computed(() =>
  props.tasks
    .filter((t) => t.kind !== 'questionnaire' || (t.config.scoring_mode ?? 'none') !== 'none')
    .map((task) => ({ task, count: progressById.value.get(task.id)?.submitted ?? 0 }))
    .filter((w) => w.count > 0),
)
const waitingById = computed(() => new Map(waiting.value.map((w) => [w.task.id, w.count])))
const waitingTotal = computed(() => waiting.value.reduce((n, w) => n + w.count, 0))
const draftCount = computed(() => props.tasks.filter((t) => !t.is_published).length)

function sentText(task: BatchTask): string {
  const p = progressById.value.get(task.id)
  return `${p ? p.submitted + p.revision_requested + p.graded : 0}/${p?.target ?? 0} terkumpul`
}
/** Info yang khas untuk tiap tipe, supaya baris tidak sekadar metadata seragam. */
function kindDetail(task: BatchTask): string {
  if (task.kind === 'questionnaire') return `${task.questions.length} soal`
  if (task.kind === 'assignment') return `${splitQaCriteriaItems(task.qa_criteria).length} kriteria`
  const parts = [
    task.description,
    task.config.constraints,
    task.config.architecture,
    task.deliverable,
    task.qa_criteria,
  ]
  return `Spec ${parts.filter((p) => p?.trim()).length}/5 terisi`
}

function select(id: string) {
  selectedId.value = id
  detailOpen.value = true
}

// --- Editor ---
type Editing = { key: number; draft: TaskDraft; startIn: 'build' | 'preview' | 'responses' }
const editing = shallowRef<Editing | null>(null)
const editor = ref<{ dirty: boolean; draft: TaskDraft } | null>(null)
let editorKey = 0

function open(draft: TaskDraft, startIn: Editing['startIn'] = 'build') {
  editing.value = { key: (editorKey += 1), draft, startIn }
  window.scrollTo({ top: 0 })
}
const nextOrder = () => Math.max(0, ...props.tasks.map((t) => t.sort_order)) + 1

function create(kind: BatchTaskKind) {
  open(emptyDraft(kind, selected.value?.stage_label ?? '', nextOrder()))
}
function openQuiz(task: BatchTask, startIn: Editing['startIn']) {
  open(draftFromTask(task), startIn)
}

/** Dipakai juga oleh halaman induk sebelum berpindah tab. */
async function confirmLeave(): Promise<boolean> {
  if (!editing.value || !editor.value?.dirty) return true
  return ask({
    title: 'Tinggalkan tanpa menyimpan?',
    message: 'Perubahan yang belum disimpan akan hilang.',
    confirmLabel: 'Tinggalkan',
    cancelLabel: 'Lanjut menyunting',
    tone: 'danger',
  })
}
async function closeEditor() {
  if (!(await confirmLeave())) return
  if (editor.value?.draft.id) selectedId.value = editor.value.draft.id
  editing.value = null
}
defineExpose({ confirmLeave })

onBeforeRouteLeave(confirmLeave)
function warnUnload(e: BeforeUnloadEvent) {
  if (editing.value && editor.value?.dirty) e.preventDefault()
}
onMounted(() => window.addEventListener('beforeunload', warnUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', warnUnload))

async function remove(task: BatchTask) {
  const ok = await ask({
    title: `Hapus ${kindMeta(task.kind).label.toLowerCase()}?`,
    message: `"${task.title}" akan dihapus permanen.`,
    confirmLabel: 'Hapus',
    tone: 'danger',
  })
  if (!ok) return
  try {
    await deleteMutation.mutateAsync({ batchId: props.batchId, taskId: task.id })
    detailOpen.value = false
    toast.success('Item dihapus.')
  } catch (err) {
    toast.error(apiErrorMessage(err, 'Gagal menghapus. Coba lagi.'))
  }
}
</script>

<template>
  <section data-testid="task-workspace">
    <template v-if="editing">
      <AssignmentEditor
        v-if="editing.draft.kind === 'assignment'"
        ref="editor"
        :key="editing.key"
        :batch-id="batchId"
        :initial="editing.draft"
        :tasks="tasks"
        @back="closeEditor"
      />
      <ProjectSpecEditor
        v-else-if="editing.draft.kind === 'project_requirement'"
        ref="editor"
        :key="editing.key"
        :batch-id="batchId"
        :initial="editing.draft"
        :tasks="tasks"
        @back="closeEditor"
      />
      <QuestionnaireWorkspace
        v-else
        ref="editor"
        :key="editing.key"
        :batch-id="batchId"
        :initial="editing.draft"
        :tasks="tasks"
        :progress="progressById.get(editing.draft.id) ?? null"
        :can-manage="canManage"
        :start-in="editing.startIn"
        @back="closeEditor"
      />
    </template>

    <div v-else class="space-y-4">
      <div
        v-if="tasks.length > 0"
        class="grid grid-cols-1 gap-x-10 gap-y-5 p-5 lg:grid-cols-[minmax(0,1fr)_18rem] sm:px-6"
        :class="panelClass"
      >
        <WeightBudget :tasks="tasks" :selected-id="selected?.id ?? ''" @select="select" />
        <div class="lg:border-l lg:border-gray-200 lg:pl-8 dark:lg:border-gray-800">
          <p class="text-sm font-semibold text-gray-950 dark:text-white">
            {{ waitingTotal > 0 ? `${waitingTotal} menunggu dinilai` : 'Tidak ada antrean nilai' }}
          </p>
          <ul v-if="waiting.length > 0" class="mt-1">
            <li v-for="w in waiting.slice(0, 3)" :key="w.task.id">
              <button
                type="button"
                class="flex min-h-9 w-full items-center justify-between gap-3 text-left text-sm text-[#0369A1] hover:underline dark:text-sky-300"
                @click="select(w.task.id)"
              >
                <span class="truncate">{{ w.task.title }}</span>
                <span class="tabular-nums">{{ w.count }}</span>
              </button>
            </li>
          </ul>
          <p class="mt-1 tabular-nums" :class="mutedClass">
            {{ tasks.length }} item, {{ tasks.length - draftCount }} tayang, {{ draftCount }} draf
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <div :class="segmentGroupClass" role="group" aria-label="Filter tipe">
          <button
            type="button"
            :aria-pressed="kindFilter === ''"
            :class="segmentClass(kindFilter === '')"
            @click="kindFilter = ''"
          >
            Semua <span class="tabular-nums">{{ tasks.length }}</span>
          </button>
          <button
            v-for="k in KINDS"
            :key="k.kind"
            type="button"
            :aria-pressed="kindFilter === k.kind"
            :class="segmentClass(kindFilter === k.kind)"
            :data-testid="`filter-${k.kind}`"
            @click="kindFilter = k.kind"
          >
            {{ k.label }}
            <span class="tabular-nums">{{ tasks.filter((t) => t.kind === k.kind).length }}</span>
          </button>
        </div>
        <input
          v-model="search"
          type="search"
          aria-label="Cari tugas"
          placeholder="Cari judul atau fase"
          :class="[fieldClass, 'h-11 !w-56 flex-1 sm:flex-none']"
        />
        <select v-model="grouping" aria-label="Kelompokkan" :class="[fieldClass, 'h-11 !w-auto']">
          <option value="phase">Per fase</option>
          <option value="kind">Per tipe</option>
        </select>
        <div v-if="canManage" class="flex flex-wrap gap-2 xl:ml-auto">
          <BaseButton
            v-for="k in KINDS"
            :key="k.kind"
            variant="outline"
            :data-testid="`create-${k.kind}`"
            @click="create(k.kind)"
          >
            <Plus class="size-4" aria-hidden="true" />{{ k.create }}
          </BaseButton>
        </div>
      </div>

      <div v-if="tasks.length === 0" class="p-8" :class="panelClass">
        <h2 class="text-lg font-bold text-gray-950 dark:text-white">Batch ini belum punya tugas</h2>
        <p class="mt-1 max-w-prose" :class="mutedClass">
          Mulai dari tugas untuk fase pertama, misalnya seleksi awal. Item baru berstatus draf
          sampai Anda menayangkannya.
        </p>
      </div>
      <p v-else-if="filtered.length === 0" class="p-6" :class="[panelClass, mutedClass]">
        Tidak ada item yang cocok. Ubah kata pencarian atau filter tipe.
      </p>

      <div
        v-else
        class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(20rem,2fr)_minmax(0,3fr)]"
      >
        <div class="overflow-hidden" :class="[panelClass, detailOpen ? 'hidden lg:block' : '']">
          <section
            v-for="g in groups"
            :key="g.key"
            class="border-b border-gray-200 last:border-b-0 dark:border-gray-800"
          >
            <h3
              class="flex items-baseline justify-between gap-3 bg-gray-50 px-4 py-2.5 text-sm font-bold text-gray-950 dark:bg-gray-950 dark:text-white"
            >
              {{ g.label }}
              <span class="font-medium text-gray-600 tabular-nums dark:text-gray-300">
                {{ g.tasks.length }} item, {{ g.weight }}%
              </span>
            </h3>
            <ul class="divide-y divide-gray-200 dark:divide-gray-800">
              <li v-for="t in g.tasks" :key="t.id">
                <button
                  type="button"
                  class="flex w-full items-start gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0369A1]"
                  :class="
                    t.id === selected?.id
                      ? 'bg-sky-50 dark:bg-sky-950/50'
                      : 'hover:bg-gray-50 dark:hover:bg-gray-800/60'
                  "
                  :aria-current="t.id === selected?.id"
                  data-testid="task-row"
                  @click="select(t.id)"
                >
                  <TaskKindIcon :kind="t.kind" />
                  <span class="min-w-0 flex-1">
                    <span class="flex items-start justify-between gap-3">
                      <span class="font-semibold text-gray-950 dark:text-white">{{ t.title }}</span>
                      <span class="text-sm font-bold text-gray-950 tabular-nums dark:text-white">
                        {{ t.weight_percent }}%
                      </span>
                    </span>
                    <span
                      class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-600 tabular-nums dark:text-gray-300"
                    >
                      <TaskStatusBadge v-if="taskLifecycle(t) !== 'active'" :task="t" />
                      <span>{{ kindDetail(t) }}</span>
                      <span v-if="t.is_published">{{ sentText(t) }}</span>
                      <span
                        v-if="waitingById.get(t.id)"
                        class="font-semibold text-gray-950 dark:text-white"
                      >
                        {{ waitingById.get(t.id) }} menunggu dinilai
                      </span>
                      <span
                        v-if="t.due_at"
                        :class="
                          deadlineMeta(t.due_at, 'not_submitted')?.hint === 'Terlewat'
                            ? 'font-semibold text-rose-700 dark:text-rose-300'
                            : ''
                        "
                      >
                        {{ deadlineMeta(t.due_at, 'graded')?.text }}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            </ul>
          </section>
        </div>

        <TaskDetailPane
          v-if="selected"
          class="lg:sticky lg:top-22"
          :class="detailOpen ? '' : 'hidden lg:block'"
          :task="selected"
          :progress="progressById.get(selected.id) ?? null"
          :batch-id="batchId"
          :can-manage="canManage"
          @back="detailOpen = false"
          @edit="open(draftFromTask(selected))"
          @preview="openQuiz(selected, 'preview')"
          @responses="openQuiz(selected, 'responses')"
          @duplicate="open(duplicateDraft(selected, nextOrder()))"
          @remove="remove(selected)"
        />
      </div>
    </div>

    <ConfirmDialog v-bind="dialog" @confirm="answer(true)" @cancel="answer(false)" />
  </section>
</template>
