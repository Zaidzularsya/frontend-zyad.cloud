import type {
  AnswerMap,
  BatchTask,
  QuestionnaireQuestion,
  QuestionnaireSection,
  QuestionType,
  ScoringMode,
  TaskRespondent,
} from '../types'
import { isValidHttpUrl } from './task-helpers'

export interface QuestionTypeMeta {
  type: QuestionType
  label: string
  hint: string
}

export const QUESTION_TYPES: QuestionTypeMeta[] = [
  { type: 'single_choice', label: 'Pilihan ganda', hint: 'Satu jawaban' },
  { type: 'multi_choice', label: 'Kotak centang', hint: 'Beberapa jawaban' },
  { type: 'scale', label: 'Skala', hint: 'Rating 2 sampai 10' },
  { type: 'text', label: 'Teks singkat', hint: 'Satu baris' },
  { type: 'textarea', label: 'Esai / studi kasus', hint: 'Jawaban panjang' },
  { type: 'link', label: 'Tautan file', hint: 'Drive, repo, atau video' },
  { type: 'code', label: 'Kode', hint: 'Potongan kode' },
]

export function questionTypeLabel(type: QuestionType): string {
  return QUESTION_TYPES.find((item) => item.type === type)?.label ?? type
}

export function isChoice(q: Pick<QuestionnaireQuestion, 'type'>): boolean {
  return q.type === 'single_choice' || q.type === 'multi_choice'
}

export function canDriveCondition(q: Pick<QuestionnaireQuestion, 'type'>): boolean {
  return isChoice(q) || q.type === 'scale'
}

export function scaleValues(q: QuestionnaireQuestion): string[] {
  return Array.from({ length: q.scale_max || 5 }, (_, i) => String(i + 1))
}

/** Nilai yang bisa dipilih pada soal pilihan atau skala. */
export function answerChoices(q: QuestionnaireQuestion): string[] {
  return q.type === 'scale' ? scaleValues(q) : (q.options ?? [])
}

export function newId(prefix: string): string {
  // getRandomValues juga tersedia di http://*.localhost, tidak seperti randomUUID.
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return prefix + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function createQuestion(type: QuestionType, sectionId: string): QuestionnaireQuestion {
  const base: QuestionnaireQuestion = {
    id: newId('q_'),
    section_id: sectionId,
    question: '',
    type,
    required: true,
  }
  if (type === 'scale') return { ...base, scale_max: 5 }
  return isChoice({ type }) ? { ...base, options: ['', ''] } : base
}

/**
 * Pertanyaan yang tampil untuk jawaban saat ini. Jawaban soal yang tersembunyi dianggap
 * kosong, sama seperti di backend, sehingga soal turunannya ikut tersembunyi.
 */
export function visibleQuestions(
  questions: QuestionnaireQuestion[],
  answers: AnswerMap,
): QuestionnaireQuestion[] {
  const shown = new Set<string>()
  return questions.filter((q) => {
    const cond = q.show_if
    if (cond) {
      const values = shown.has(cond.question_id) ? (answers[cond.question_id] ?? []) : []
      if (values.length === 0) return false
      if (values.includes(cond.value) !== (cond.operator === 'equals')) return false
    }
    shown.add(q.id)
    return true
  })
}

export function isAnswered(q: QuestionnaireQuestion, answers: AnswerMap): boolean {
  return (answers[q.id] ?? []).some((v) => v.trim() !== '')
}

export function answerError(q: QuestionnaireQuestion, answers: AnswerMap): string {
  if (!isAnswered(q, answers)) return q.required ? 'Pertanyaan ini wajib diisi.' : ''
  if (q.type === 'link' && !isValidHttpUrl(answers[q.id]?.[0] ?? '')) {
    return 'Tautan harus diawali http:// atau https://.'
  }
  return ''
}

/** Buang jawaban yang opsinya sudah tidak ada, misalnya draf lama setelah soal diubah. */
export function pruneAnswers(questions: QuestionnaireQuestion[], answers: AnswerMap): AnswerMap {
  const out: AnswerMap = {}
  for (const q of questions) {
    const values = answers[q.id] ?? []
    const kept = canDriveCondition(q)
      ? values.filter((v) => answerChoices(q).includes(v))
      : [...values]
    if (kept.length > 0) out[q.id] = kept
  }
  return out
}

/** Masalah yang menghalangi penayangan, per ID pertanyaan. Mengikuti validasi backend. */
export function questionIssues(questions: QuestionnaireQuestion[]): Record<string, string> {
  const issues: Record<string, string> = {}
  const before = new Map<string, QuestionnaireQuestion>()
  for (const q of questions) {
    const issue = findIssue(q, before)
    if (issue) issues[q.id] = issue
    before.set(q.id, q)
  }
  return issues
}

function findIssue(q: QuestionnaireQuestion, before: Map<string, QuestionnaireQuestion>): string {
  if (!q.question.trim()) return 'Teks pertanyaan belum diisi.'
  if (isChoice(q)) {
    const options = (q.options ?? []).map((o) => o.trim())
    if (options.length < 2) return 'Butuh minimal dua opsi.'
    if (options.some((o) => !o)) return 'Ada opsi yang masih kosong.'
    if (new Set(options).size !== options.length) return 'Ada opsi yang sama.'
  }
  if (q.show_if) {
    const source = before.get(q.show_if.question_id)
    if (!source) return 'Syarat tampil harus merujuk pertanyaan di atasnya.'
    if (!answerChoices(source).includes(q.show_if.value)) return 'Pilih nilai untuk syarat tampil.'
  }
  return ''
}

export function isAutoScored(q: QuestionnaireQuestion): boolean {
  return isChoice(q) && (q.correct?.length ?? 0) > 0 && (q.points ?? 0) > 0
}

/** Total poin yang menentukan nilai akhir pada mode penilaian tertentu. */
export function totalPoints(questions: QuestionnaireQuestion[], mode: ScoringMode): number {
  if (mode === 'none') return 0
  return questions
    .filter((q) => mode === 'manual' || isAutoScored(q))
    .reduce((sum, q) => sum + (q.points ?? 0), 0)
}

export interface SectionGroup {
  section: QuestionnaireSection
  questions: QuestionnaireQuestion[]
}

/** Kelompokkan menurut bagian. Soal tanpa bagian yang dikenal masuk ke bagian pertama. */
export function groupBySection(
  questions: QuestionnaireQuestion[],
  sections: QuestionnaireSection[],
): SectionGroup[] {
  const list = sections.length > 0 ? sections : [{ id: '', title: '' }]
  const known = new Set(list.map((s) => s.id))
  return list.map((section, index) => ({
    section,
    questions: questions.filter((q) => {
      const id = q.section_id ?? ''
      return known.has(id) ? id === section.id : index === 0
    }),
  }))
}

export interface QuestionStats {
  question: QuestionnaireQuestion
  answered: number
  counts: { value: string; count: number; percent: number; correct: boolean }[]
  average: number | null
  texts: { name: string; value: string }[]
}

/** Ringkasan jawaban per pertanyaan. Draf tidak dihitung karena belum dikirim. */
export function questionStats(
  questions: QuestionnaireQuestion[],
  respondents: TaskRespondent[],
): QuestionStats[] {
  const sent = respondents.filter((r) => r.submission && r.submission.status !== 'draft')
  return questions.map((question) => {
    const rows = sent
      .map((r) => ({ name: r.full_name, values: r.submission?.answer_map?.[question.id] ?? [] }))
      .filter((r) => r.values.length > 0)
    const choices = canDriveCondition(question) ? answerChoices(question) : []
    return {
      question,
      answered: rows.length,
      counts: choices.map((value) => {
        const count = rows.filter((r) => r.values.includes(value)).length
        return {
          value,
          count,
          percent: rows.length > 0 ? Math.round((count / rows.length) * 100) : 0,
          correct: question.correct?.includes(value) ?? false,
        }
      }),
      average:
        question.type === 'scale' && rows.length > 0
          ? rows.reduce((sum, r) => sum + Number(r.values[0]), 0) / rows.length
          : null,
      texts:
        choices.length > 0 ? [] : rows.map((r) => ({ name: r.name, value: r.values[0] ?? '' })),
    }
  })
}

export type TaskLifecycle = 'draft' | 'active' | 'closed'

export function taskLifecycle(task: Pick<BatchTask, 'is_published' | 'config'>): TaskLifecycle {
  if (!task.is_published) return 'draft'
  return task.config?.closed ? 'closed' : 'active'
}

export interface PhaseGroup {
  key: string
  label: string
  tasks: BatchTask[]
  weight: number
}

/** Kelompokkan tugas menurut fase, urut sesuai kemunculan pertama di perjalanan belajar. */
export function groupByPhase(tasks: BatchTask[]): PhaseGroup[] {
  const groups = new Map<string, PhaseGroup>()
  for (const task of [...tasks].sort((a, b) => a.sort_order - b.sort_order)) {
    const label = task.stage_label.trim()
    const key = label.toLowerCase()
    const group = groups.get(key) ?? { key, label: label || 'Tanpa fase', tasks: [], weight: 0 }
    group.tasks.push(task)
    group.weight += task.weight_percent
    groups.set(key, group)
  }
  return [...groups.values()]
}
