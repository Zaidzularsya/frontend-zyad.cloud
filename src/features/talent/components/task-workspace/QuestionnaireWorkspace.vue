<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Sortable from 'sortablejs'
import { Eye, PencilLine, Plus, Trash2, Users } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useToast } from '@/components/ui/toast'

import { useTaskEditor } from '../../composables/useTaskEditor'
import type {
  AnswerMap,
  BatchTask,
  QuestionnaireQuestion,
  QuestionType,
  TaskProgress,
} from '../../types'
import {
  createQuestion,
  groupBySection,
  newId,
  QUESTION_TYPES,
  questionIssues,
  questionTypeLabel,
  taskLifecycle,
} from '../../utils/questionnaire'
import { removeOption, renameOption, type TaskDraft } from '../../utils/task-draft'
import QuestionnaireFill from '../QuestionnaireFill.vue'
import EditorHeader from './EditorHeader.vue'
import QuestionCard from './QuestionCard.vue'
import QuestionInspector from './QuestionInspector.vue'
import QuestionnaireSettings from './QuestionnaireSettings.vue'
import QuestionTypeIcon from './QuestionTypeIcon.vue'
import ResponsesPanel from './ResponsesPanel.vue'
import { fieldClass, iconButtonClass, panelClass, segmentClass, segmentGroupClass } from './ui'

type Mode = 'build' | 'preview' | 'responses'

const props = defineProps<{
  batchId: string
  initial: TaskDraft
  tasks: BatchTask[]
  progress: TaskProgress | null
  canManage: boolean
  startIn: Mode
}>()
defineEmits<{ back: [] }>()

const { draft, dirty, saving, error, save } = useTaskEditor(props.batchId, props.initial)
const toast = useToast()
defineExpose({ dirty, draft })

const mode = ref<Mode>(props.startIn)
const sideTab = ref<'question' | 'settings'>('settings')
const activeId = ref('')
const canvas = ref<HTMLElement | null>(null)

const sections = computed(() => draft.config.sections ?? [])
const groups = computed(() => groupBySection(draft.questions, sections.value))
const ordered = computed(() => groups.value.flatMap((g) => g.questions))
const numbers = computed(() => new Map(ordered.value.map((q, i) => [q.id, i + 1])))
const issues = computed(() => questionIssues(ordered.value))
const issueCount = computed(() => Object.keys(issues.value).length)
const scoring = computed(() => draft.config.scoring_mode ?? 'none')
const lifecycle = computed(() => taskLifecycle(draft))
const activeIndex = computed(() => draft.questions.findIndex((q) => q.id === activeId.value))

const sentCount = computed(() => {
  const p = props.progress
  return p ? p.submitted + p.revision_requested + p.graded : 0
})
// Soal yang sudah dijawab tidak boleh dihapus atau berganti arti; backend juga menolaknya.
const savedQuestions = computed(() =>
  sentCount.value > 0 ? (props.tasks.find((t) => t.id === draft.id)?.questions ?? []) : [],
)
function savedVersion(id: string) {
  return savedQuestions.value.find((q) => q.id === id)
}

function conditionText(q: QuestionnaireQuestion): string {
  if (!q.show_if) return ''
  const no = numbers.value.get(q.show_if.question_id)
  const verb = q.show_if.operator === 'equals' ? '' : 'bukan '
  return `Tampil jika nomor ${no ?? '?'} ${verb}"${q.show_if.value}"`
}

async function select(id: string, scroll = false) {
  activeId.value = id
  sideTab.value = 'question'
  if (!scroll) return
  await nextTick()
  const card = canvas.value?.querySelector<HTMLElement>(`[data-question-card="${id}"]`)
  card?.scrollIntoView({ block: 'center' })
  card?.querySelector('textarea')?.focus({ preventScroll: true })
}

/** Sisipkan setelah soal aktif, atau di akhir bagian terakhir. */
function insert(question: QuestionnaireQuestion) {
  const at = activeIndex.value
  draft.questions.splice(at >= 0 ? at + 1 : draft.questions.length, 0, question)
  void select(question.id, true)
}

function addQuestion(type: QuestionType) {
  const sectionId =
    draft.questions[activeIndex.value]?.section_id ??
    sections.value[sections.value.length - 1]?.id ??
    ''
  insert(createQuestion(type, sectionId))
}

function duplicate(q: QuestionnaireQuestion) {
  insert({ ...(JSON.parse(JSON.stringify(q)) as QuestionnaireQuestion), id: newId('q_') })
}

function removeQuestion(id: string) {
  const index = draft.questions.findIndex((q) => q.id === id)
  const removed = draft.questions[index]
  if (!removed) return
  draft.questions.splice(index, 1)
  activeId.value = ''
  sideTab.value = 'settings'
  toast.success('Pertanyaan dihapus.', {
    label: 'Urungkan',
    run: () => draft.questions.splice(index, 0, removed),
  })
}

/** Taruh soal pada posisi tertentu di sebuah bagian. */
function place(id: string, sectionId: string, position: number) {
  const question = draft.questions.find((q) => q.id === id)
  if (!question) return
  const next = groups.value.map((g) => ({
    id: g.section.id,
    questions: g.questions.filter((q) => q.id !== id),
  }))
  next.find((g) => g.id === sectionId)?.questions.splice(position, 0, question)
  question.section_id = sectionId
  draft.questions = next.flatMap((g) => g.questions)
}

function move(q: QuestionnaireQuestion, step: -1 | 1) {
  const gi = groups.value.findIndex((g) => g.questions.some((x) => x.id === q.id))
  const group = groups.value[gi]
  if (!group) return
  const target = group.questions.findIndex((x) => x.id === q.id) + step
  if (target >= 0 && target < group.questions.length) return place(q.id, group.section.id, target)
  const neighbour = groups.value[gi + step]
  if (neighbour) place(q.id, neighbour.section.id, step > 0 ? 0 : neighbour.questions.length)
}

function canMove(q: QuestionnaireQuestion, step: -1 | 1): boolean {
  const last = groups.value.length - 1
  const gi = groups.value.findIndex((g) => g.questions.some((x) => x.id === q.id))
  const list = groups.value[gi]?.questions ?? []
  const edge = list[step > 0 ? list.length - 1 : 0]?.id === q.id
  return !edge || (step > 0 ? gi < last : gi > 0)
}

function addSection() {
  draft.config.sections = [
    ...sections.value,
    { id: newId('s_'), title: `Bagian ${sections.value.length + 1}` },
  ]
}

function removeSection(id: string) {
  const index = sections.value.findIndex((s) => s.id === id)
  const heir = sections.value[index - 1] ?? sections.value[index + 1]
  if (!heir) return
  const kept = groups.value.flatMap((g) =>
    g.questions.map((q) => (g.section.id === id ? { ...q, section_id: heir.id } : q)),
  )
  draft.questions = kept
  draft.config.sections = sections.value.filter((s) => s.id !== id)
}

function toggleCorrect(q: QuestionnaireQuestion, option: string) {
  const current = q.correct ?? []
  if (q.type === 'single_choice') q.correct = [option]
  else {
    q.correct = current.includes(option)
      ? current.filter((c) => c !== option)
      : [...current, option]
  }
  if (!q.points) q.points = 10
}

// Sortable memindahkan DOM sendiri. Kembalikan dulu, lalu biarkan Vue merender dari state.
let sortables: Sortable[] = []
function mountSortables() {
  sortables.forEach((s) => s.destroy())
  sortables = [...(canvas.value?.querySelectorAll<HTMLElement>('[data-section-list]') ?? [])].map(
    (el) =>
      Sortable.create(el, {
        group: 'questions',
        handle: '.drag-handle',
        draggable: '[data-question-item]',
        animation: 120,
        ghostClass: 'opacity-40',
        onEnd: ({ item, from, to, oldDraggableIndex, newDraggableIndex }) => {
          const id = item.dataset.questionItem
          const target = to.dataset.sectionList
          item.remove()
          from.insertBefore(item, from.children[oldDraggableIndex ?? 0] ?? null)
          if (id && target !== undefined) place(id, target, newDraggableIndex ?? 0)
        },
      }),
  )
}
watch([mode, () => sections.value.map((s) => s.id).join()], () => void nextTick(mountSortables))
onMounted(mountSortables)
onBeforeUnmount(() => sortables.forEach((s) => s.destroy()))

async function submit(target: 'draft' | 'active' | 'closed') {
  if (target !== 'draft') {
    const firstIssue = ordered.value.find((q) => issues.value[q.id])
    if (ordered.value.length === 0 || firstIssue) {
      mode.value = 'build'
      error.value = firstIssue
        ? `Perbaiki dulu ${issueCount.value} pertanyaan yang belum lengkap.`
        : 'Tambahkan minimal satu pertanyaan sebelum menayangkan.'
      if (firstIssue) void select(firstIssue.id, true)
      return
    }
  }
  const saved = await save({
    is_published: target !== 'draft',
    config: { ...draft.config, closed: target === 'closed' },
  })
  if (saved) {
    toast.success(
      {
        draft: 'Draf kuesioner tersimpan.',
        active: 'Kuesioner aktif untuk peserta.',
        closed: 'Kuesioner ditutup. Jawaban baru ditolak.',
      }[target],
    )
  }
}

const previewAnswers = ref<AnswerMap>({})
const previewNarrow = ref(false)
const previewFill = ref<InstanceType<typeof QuestionnaireFill> | null>(null)
const previewDone = ref(false)
function resetPreview() {
  previewAnswers.value = {}
  previewDone.value = false
  previewFill.value?.reset()
}
async function trySubmitPreview() {
  previewDone.value = (await previewFill.value?.validate()) ?? false
}
watch(mode, resetPreview)
</script>

<template>
  <div class="space-y-4" data-testid="questionnaire-workspace">
    <EditorHeader
      :draft="draft"
      kind-label="Kuesioner"
      :dirty="dirty"
      :error="error"
      @back="$emit('back')"
    >
      <template #tabs>
        <div :class="segmentGroupClass" role="tablist" aria-label="Mode kuesioner">
          <button
            v-if="canManage"
            type="button"
            role="tab"
            :aria-selected="mode === 'build'"
            :class="segmentClass(mode === 'build')"
            data-testid="mode-build"
            @click="mode = 'build'"
          >
            <PencilLine class="hidden size-4 sm:block" aria-hidden="true" />Susun
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'preview'"
            :class="segmentClass(mode === 'preview')"
            data-testid="mode-preview"
            @click="mode = 'preview'"
          >
            <Eye class="hidden size-4 sm:block" aria-hidden="true" />Pratinjau
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="mode === 'responses'"
            :disabled="!draft.id"
            :class="[segmentClass(mode === 'responses'), 'disabled:opacity-50']"
            data-testid="mode-responses"
            @click="mode = 'responses'"
          >
            <Users class="hidden size-4 sm:block" aria-hidden="true" />Respons
            <span class="tabular-nums">{{ sentCount }}</span>
          </button>
        </div>
      </template>
      <template v-if="canManage && mode !== 'responses'" #actions>
        <template v-if="lifecycle === 'draft'">
          <BaseButton
            variant="outline"
            :disabled="saving || (!dirty && Boolean(draft.id))"
            data-testid="save-draft"
            @click="submit('draft')"
          >
            Simpan draf
          </BaseButton>
          <BaseButton :disabled="saving" data-testid="publish" @click="submit('active')">
            {{ saving ? 'Menyimpan...' : 'Tayangkan' }}
          </BaseButton>
        </template>
        <template v-else>
          <BaseButton
            variant="outline"
            :disabled="saving"
            data-testid="toggle-closed"
            @click="submit(lifecycle === 'closed' ? 'active' : 'closed')"
          >
            {{ lifecycle === 'closed' ? 'Buka lagi' : 'Tutup kuesioner' }}
          </BaseButton>
          <BaseButton :disabled="saving || !dirty" @click="submit(lifecycle)">
            {{ saving ? 'Menyimpan...' : 'Simpan perubahan' }}
          </BaseButton>
        </template>
      </template>
    </EditorHeader>

    <!-- SUSUN -->
    <div
      v-if="mode === 'build'"
      class="grid grid-cols-1 items-start gap-4 lg:grid-cols-[13rem_minmax(0,1fr)] 2xl:grid-cols-[14rem_minmax(0,1fr)_21rem]"
    >
      <aside
        class="p-3 lg:sticky lg:top-44 lg:max-h-[calc(100vh-12rem)] lg:overflow-y-auto"
        :class="panelClass"
      >
        <h3 class="px-2 pb-1 text-sm font-semibold text-gray-950 dark:text-white">Tambah soal</h3>
        <div class="flex gap-1 overflow-x-auto lg:block">
          <button
            v-for="t in QUESTION_TYPES"
            :key="t.type"
            type="button"
            class="flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg px-2 text-left text-sm text-gray-800 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-[#0369A1] lg:w-full dark:text-gray-100 dark:hover:bg-gray-800"
            :data-testid="`add-${t.type}`"
            @click="addQuestion(t.type)"
          >
            <QuestionTypeIcon :type="t.type" />
            <span>
              <span class="block font-medium whitespace-nowrap">{{ t.label }}</span>
              <span class="hidden text-xs text-gray-600 lg:block dark:text-gray-300">
                {{ t.hint }}
              </span>
            </span>
          </button>
        </div>
        <nav
          v-if="ordered.length > 0"
          class="mt-3 hidden border-t border-gray-200 pt-3 lg:block dark:border-gray-800"
          aria-label="Daftar pertanyaan"
        >
          <h3 class="px-2 pb-1 text-sm font-semibold text-gray-950 dark:text-white">Susunan</h3>
          <button
            v-for="q in ordered"
            :key="q.id"
            type="button"
            class="flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm"
            :class="
              q.id === activeId
                ? 'bg-sky-50 font-semibold text-[#0369A1] dark:bg-sky-950/60 dark:text-sky-200'
                : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800'
            "
            @click="select(q.id, true)"
          >
            <span class="w-5 shrink-0 text-right tabular-nums">{{ numbers.get(q.id) }}</span>
            <span class="min-w-0 flex-1 truncate">
              {{ q.question || questionTypeLabel(q.type) }}
            </span>
            <span
              v-if="issues[q.id]"
              class="size-2 shrink-0 rounded-full bg-amber-500"
              :title="issues[q.id]"
            >
              <span class="sr-only">Belum lengkap</span>
            </span>
          </button>
        </nav>
      </aside>

      <div ref="canvas" class="min-w-0 space-y-4">
        <div class="space-y-2 p-5" :class="panelClass">
          <label for="quiz-title" class="sr-only">Judul kuesioner</label>
          <textarea
            id="quiz-title"
            v-model="draft.title"
            rows="1"
            maxlength="200"
            placeholder="Judul kuesioner"
            class="field-sizing-content w-full resize-none bg-transparent text-2xl font-bold text-gray-950 placeholder:text-gray-500 focus:outline-none dark:text-white dark:placeholder:text-gray-400"
            @keydown.enter.prevent
          />
          <textarea
            v-model="draft.description"
            aria-label="Pengantar kuesioner"
            rows="2"
            maxlength="4000"
            placeholder="Pengantar: tujuan kuesioner dan perkiraan waktu mengisi"
            class="w-full resize-y bg-transparent text-sm leading-relaxed text-gray-700 placeholder:text-gray-500 focus:outline-none dark:text-gray-200 dark:placeholder:text-gray-400"
          />
        </div>

        <p
          v-if="savedQuestions.length > 0"
          class="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-100"
        >
          {{ sentCount }} peserta sudah menjawab. Soal dan opsi lama tidak bisa dihapus; Anda masih
          bisa menambah soal dan mengubah urutan.
        </p>

        <section v-for="(group, gi) in groups" :key="group.section.id" class="space-y-3">
          <div v-if="groups.length > 1" class="flex items-start gap-2 pt-3">
            <div class="min-w-0 flex-1 space-y-2">
              <input
                v-model="group.section.title"
                maxlength="200"
                :aria-label="`Judul bagian ${gi + 1}`"
                :placeholder="`Judul bagian ${gi + 1}`"
                :class="[fieldClass, 'h-10 font-semibold']"
              />
              <input
                v-model="group.section.description"
                maxlength="500"
                :aria-label="`Penjelasan bagian ${gi + 1}`"
                placeholder="Penjelasan bagian (opsional)"
                :class="[fieldClass, 'h-10']"
              />
            </div>
            <button
              type="button"
              :class="iconButtonClass"
              :aria-label="`Hapus bagian ${gi + 1}, soalnya dipindah ke bagian lain`"
              title="Hapus bagian. Soalnya dipindah ke bagian lain."
              @click="removeSection(group.section.id)"
            >
              <Trash2 class="size-4" aria-hidden="true" />
            </button>
          </div>
          <div class="relative">
            <p
              v-if="group.questions.length === 0"
              class="pointer-events-none absolute inset-0 grid place-items-center px-4 text-center text-sm text-gray-600 dark:text-gray-300"
            >
              {{
                ordered.length === 0
                  ? 'Pilih tipe soal di daftar "Tambah soal" untuk memulai.'
                  : 'Seret soal ke sini.'
              }}
            </p>
            <div
              :data-section-list="group.section.id"
              class="min-h-20 space-y-3 rounded-xl"
              :class="
                group.questions.length === 0
                  ? 'border border-dashed border-gray-400 dark:border-gray-600'
                  : ''
              "
            >
              <div v-for="q in group.questions" :key="q.id" :data-question-item="q.id">
                <QuestionCard
                  :question="q"
                  :number="numbers.get(q.id) ?? 0"
                  :active="q.id === activeId"
                  :scored="scoring !== 'none'"
                  :issue="issues[q.id] ?? ''"
                  :locked="Boolean(savedVersion(q.id))"
                  :locked-options="savedVersion(q.id)?.options?.length ?? 0"
                  :condition-text="conditionText(q)"
                  :can-move-up="canMove(q, -1)"
                  :can-move-down="canMove(q, 1)"
                  @select="select(q.id)"
                  @move="(step) => move(q, step)"
                  @duplicate="duplicate(q)"
                  @remove="removeQuestion(q.id)"
                  @update:text="(v) => (q.question = v)"
                  @update:help="(v) => (q.help = v)"
                  @rename-option="(i, v) => renameOption(draft.questions, q.id, i, v)"
                  @remove-option="(i) => removeOption(q, i)"
                  @add-option="q.options?.push('')"
                  @toggle-correct="(o) => toggleCorrect(q, o)"
                />
              </div>
            </div>
          </div>
        </section>
        <button
          type="button"
          class="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-[#0369A1] hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-950/50"
          data-testid="add-section"
          @click="addSection"
        >
          <Plus class="size-4" aria-hidden="true" />
          Tambah bagian
        </button>
      </div>

      <aside
        class="p-4 lg:col-start-2 2xl:sticky 2xl:top-44 2xl:col-start-3 2xl:max-h-[calc(100vh-12rem)] 2xl:overflow-y-auto"
        :class="panelClass"
      >
        <div :class="[segmentGroupClass, 'mb-5 w-full']">
          <button
            type="button"
            :aria-pressed="sideTab === 'question'"
            :class="[segmentClass(sideTab === 'question'), 'flex-1']"
            @click="sideTab = 'question'"
          >
            Soal
          </button>
          <button
            type="button"
            :aria-pressed="sideTab === 'settings'"
            :class="[segmentClass(sideTab === 'settings'), 'flex-1']"
            data-testid="tab-settings"
            @click="sideTab = 'settings'"
          >
            Kuesioner
          </button>
        </div>
        <QuestionnaireSettings v-if="sideTab === 'settings'" :model-value="draft" :tasks="tasks" />
        <QuestionInspector
          v-else-if="draft.questions[activeIndex]"
          :key="activeId"
          :model-value="draft.questions[activeIndex]!"
          :ordered="ordered"
          :scoring="scoring"
          :locked="Boolean(savedVersion(activeId))"
        />
        <p v-else class="text-sm text-gray-600 dark:text-gray-300">
          Pilih satu soal untuk mengatur jawaban, poin, dan syarat tampilnya.
        </p>
      </aside>
    </div>

    <!-- PRATINJAU -->
    <div v-else-if="mode === 'preview'" class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-gray-700 dark:text-gray-200">
          Formulir ini sama dengan yang dilihat peserta. Jawaban di sini tidak disimpan.
        </p>
        <div class="flex items-center gap-2">
          <div :class="segmentGroupClass">
            <button
              type="button"
              :aria-pressed="!previewNarrow"
              :class="segmentClass(!previewNarrow)"
              @click="previewNarrow = false"
            >
              Desktop
            </button>
            <button
              type="button"
              :aria-pressed="previewNarrow"
              :class="segmentClass(previewNarrow)"
              @click="previewNarrow = true"
            >
              HP
            </button>
          </div>
          <BaseButton variant="outline" @click="resetPreview">Ulangi</BaseButton>
        </div>
      </div>
      <div
        class="mx-auto p-5 sm:p-8"
        :class="[panelClass, previewNarrow ? 'max-w-[24rem]' : 'max-w-3xl']"
      >
        <h2 class="text-xl font-bold text-gray-950 dark:text-white">
          {{ draft.title || 'Judul kuesioner' }}
        </h2>
        <p
          v-if="draft.description"
          class="mt-2 mb-6 text-sm leading-relaxed whitespace-pre-line text-gray-700 dark:text-gray-200"
        >
          {{ draft.description }}
        </p>
        <p v-if="ordered.length === 0" class="mt-4 text-sm text-gray-600 dark:text-gray-300">
          Belum ada pertanyaan untuk ditampilkan.
        </p>
        <QuestionnaireFill
          v-else
          ref="previewFill"
          v-model="previewAnswers"
          class="mt-6"
          :questions="ordered"
          :sections="sections"
          :layout="draft.config.layout"
        >
          <template #actions="{ isLastStep }">
            <BaseButton v-if="isLastStep" @click="trySubmitPreview">Coba kirim</BaseButton>
            <p
              v-if="previewDone"
              role="status"
              class="text-sm font-medium text-emerald-800 dark:text-emerald-300"
            >
              Lolos pemeriksaan. Peserta bisa mengirim jawaban seperti ini.
            </p>
          </template>
        </QuestionnaireFill>
      </div>
    </div>

    <ResponsesPanel v-else :task-id="draft.id" :batch-id="batchId" :can-manage="canManage" />
  </div>
</template>
