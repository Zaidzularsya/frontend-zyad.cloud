import type {
  BatchRoleScope,
  BatchTask,
  BatchTaskKind,
  ProgramPhase,
  QuestionnaireQuestion,
  TaskConfig,
  UpsertBatchTaskPayload,
} from '../types'
import { isoToWibDateInput, wibDateToEndISO } from './format'
import { groupBySection, isChoice, newId } from './questionnaire'

/** Isi form editor. `due_date` berupa tanggal WIB (YYYY-MM-DD), bukan timestamp. */
export interface TaskDraft {
  id: string
  kind: BatchTaskKind
  stage_label: string
  phase: ProgramPhase
  title: string
  description: string
  role_scope: BatchRoleScope
  deliverable: string
  qa_criteria: string
  questions: QuestionnaireQuestion[]
  config: TaskConfig
  weight_percent: number
  due_date: string
  due_original: string | null
  sort_order: number
  is_published: boolean
}

export function draftFromTask(task: BatchTask): TaskDraft {
  const copy = JSON.parse(JSON.stringify(task)) as BatchTask
  const draft: TaskDraft = {
    id: copy.id,
    kind: copy.kind,
    stage_label: copy.stage_label,
    phase: copy.phase,
    title: copy.title,
    description: copy.description,
    role_scope: copy.role_scope,
    deliverable: copy.deliverable,
    qa_criteria: copy.qa_criteria,
    questions: copy.questions ?? [],
    config: copy.config ?? {},
    weight_percent: copy.weight_percent,
    due_date: isoToWibDateInput(copy.due_at),
    due_original: copy.due_at ?? null,
    sort_order: copy.sort_order,
    is_published: copy.is_published,
  }
  return draft.kind === 'questionnaire' ? withSections(draft) : draft
}

export function emptyDraft(kind: BatchTaskKind, stage: string, sortOrder: number): TaskDraft {
  const draft: TaskDraft = {
    id: '',
    kind,
    stage_label: stage,
    phase: kind === 'project_requirement' ? 'project' : 'class',
    title: '',
    description: '',
    role_scope: 'all',
    deliverable: '',
    qa_criteria: '',
    questions: [],
    config: kind === 'questionnaire' ? { scoring_mode: 'none', layout: 'scroll' } : {},
    weight_percent: 0,
    due_date: '',
    due_original: null,
    sort_order: sortOrder,
    is_published: false,
  }
  return kind === 'questionnaire' ? withSections(draft) : draft
}

/** Builder selalu bekerja dengan minimal satu bagian, dan setiap soal punya bagian. */
function withSections(draft: TaskDraft): TaskDraft {
  const sections = draft.config.sections?.length
    ? draft.config.sections
    : [{ id: newId('s_'), title: '' }]
  const questions = groupBySection(draft.questions, sections).flatMap((g) =>
    g.questions.map((q) => ({ ...q, section_id: g.section.id })),
  )
  return { ...draft, questions, config: { ...draft.config, sections } }
}

export function draftToPayload(draft: TaskDraft): UpsertBatchTaskPayload {
  const dueUnchanged = draft.due_date === isoToWibDateInput(draft.due_original)
  return {
    kind: draft.kind,
    stage_label: draft.stage_label.trim(),
    phase: draft.phase,
    title: draft.title.trim(),
    description: draft.description.trim(),
    role_scope: draft.role_scope,
    deliverable: draft.deliverable.trim(),
    qa_criteria: draft.qa_criteria.trim(),
    // Urutan array menentukan urutan tampil dan arah syarat, jadi ikuti urutan bagian.
    questions: groupBySection(draft.questions, draft.config.sections ?? []).flatMap((g) =>
      g.questions.map((q) => ({ ...q, points: Number(q.points) || 0 })),
    ),
    config: draft.config,
    weight_percent: Number(draft.weight_percent) || 0,
    due_at: dueUnchanged
      ? draft.due_original
      : draft.due_date
        ? wibDateToEndISO(draft.due_date)
        : null,
    sort_order: draft.sort_order,
    is_published: draft.is_published,
  }
}

/** Salinan selalu mulai sebagai draf agar tidak langsung terlihat peserta. */
export function duplicateDraft(task: BatchTask, sortOrder: number): TaskDraft {
  const draft = draftFromTask(task)
  return {
    ...draft,
    id: '',
    title: `${draft.title} (salinan)`.slice(0, 200),
    is_published: false,
    config: { ...draft.config, closed: false },
    sort_order: sortOrder,
  }
}

/** Ganti teks opsi beserta kunci jawaban dan syarat tampil yang merujuknya. */
export function renameOption(
  questions: QuestionnaireQuestion[],
  questionId: string,
  index: number,
  value: string,
) {
  const target = questions.find((q) => q.id === questionId)
  const previous = target?.options?.[index]
  if (!target?.options || previous === undefined) return
  target.options[index] = value
  // Opsi kosong atau ganda belum bisa dibedakan, jadi rujukannya dibiarkan.
  if (!previous || target.options.includes(previous)) return
  target.correct = target.correct?.map((c) => (c === previous ? value : c))
  for (const q of questions) {
    if (q.show_if?.question_id === questionId && q.show_if.value === previous) {
      q.show_if.value = value
    }
  }
}

export function removeOption(question: QuestionnaireQuestion, index: number) {
  const [removed] = question.options?.splice(index, 1) ?? []
  question.correct = question.correct?.filter((c) => c !== removed)
}

export function changeQuestionType(
  question: QuestionnaireQuestion,
  type: QuestionnaireQuestion['type'],
) {
  question.type = type
  if (isChoice(question)) {
    question.options = question.options?.length ? question.options : ['', '']
    if (type === 'single_choice') question.correct = question.correct?.slice(0, 1)
  } else {
    delete question.options
    delete question.correct
  }
  if (type === 'scale') question.scale_max = question.scale_max || 5
}

export interface RoleWeight {
  scope: BatchRoleScope
  label: string
  total: number
}

type Weighted = Pick<BatchTask, 'role_scope' | 'weight_percent'>

/**
 * Bobot dihitung per peran karena peserta hanya mengerjakan tugas untuk perannya.
 * Satu baris bila tidak ada tugas khusus peran.
 */
export function weightByRole(tasks: Weighted[]): RoleWeight[] {
  const sum = (scopes: BatchRoleScope[]) =>
    tasks.filter((t) => scopes.includes(t.role_scope)).reduce((n, t) => n + t.weight_percent, 0)
  if (tasks.every((t) => t.role_scope === 'all' || t.weight_percent === 0)) {
    return [{ scope: 'all', label: 'Semua peran', total: sum(['all']) }]
  }
  return [
    {
      scope: 'solution_engineer',
      label: 'Solution Engineer',
      total: sum(['all', 'solution_engineer']),
    },
    { scope: 'qa', label: 'QA', total: sum(['all', 'qa']) },
  ]
}

export function weightStatus(total: number): string {
  if (total === 100) return 'Pas 100%'
  return total > 100 ? `Lebih ${total - 100}%` : `Sisa ${100 - total}%`
}
