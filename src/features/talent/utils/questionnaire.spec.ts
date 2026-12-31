import { describe, expect, it } from 'vitest'

import type { BatchTask, QuestionnaireQuestion, TaskRespondent } from '../types'
import {
  answerError,
  createQuestion,
  groupByPhase,
  groupBySection,
  pruneAnswers,
  questionIssues,
  questionStats,
  totalPoints,
  visibleQuestions,
} from './questionnaire'

const git: QuestionnaireQuestion = {
  id: 'a',
  question: 'Pakai Git?',
  type: 'single_choice',
  required: true,
  options: ['Ya', 'Tidak'],
  correct: ['Ya'],
  points: 10,
}
const follow: QuestionnaireQuestion = {
  id: 'b',
  question: 'Seberapa sering?',
  type: 'scale',
  required: true,
  scale_max: 3,
  show_if: { question_id: 'a', operator: 'equals', value: 'Ya' },
}
const nested: QuestionnaireQuestion = {
  id: 'c',
  question: 'Kenapa?',
  type: 'textarea',
  required: false,
  points: 20,
  show_if: { question_id: 'b', operator: 'not_equals', value: '3' },
}
const all = [git, follow, nested]

function respondent(name: string, status: string, answer_map: Record<string, string[]>) {
  return { full_name: name, submission: { status, answer_map } } as unknown as TaskRespondent
}

describe('visibleQuestions', () => {
  it('menyembunyikan soal turunan bila sumbernya tersembunyi', () => {
    expect(visibleQuestions(all, { a: ['Tidak'], b: ['1'] }).map((q) => q.id)).toEqual(['a'])
    expect(visibleQuestions(all, { a: ['Ya'], b: ['1'] }).map((q) => q.id)).toEqual(['a', 'b', 'c'])
    expect(visibleQuestions(all, { a: ['Ya'], b: ['3'] }).map((q) => q.id)).toEqual(['a', 'b'])
  })
})

describe('answerError', () => {
  it('memeriksa wajib isi dan tautan', () => {
    const link: QuestionnaireQuestion = { id: 'l', question: 'x', type: 'link', required: false }
    expect(answerError(git, {})).toContain('wajib')
    expect(answerError(link, {})).toBe('')
    expect(answerError(link, { l: ['javascript:alert(1)'] })).toContain('http')
  })
})

describe('questionIssues', () => {
  it('menerima soal lengkap dan menandai soal baru yang kosong', () => {
    expect(questionIssues(all)).toEqual({})
    const fresh = createQuestion('single_choice', 's')
    expect(questionIssues([fresh])[fresh.id]).toContain('belum diisi')
  })

  it('menandai syarat yang merujuk soal di bawahnya', () => {
    expect(questionIssues([follow, git]).b).toContain('di atasnya')
  })
})

describe('totalPoints', () => {
  it('mode otomatis hanya menghitung soal berkunci', () => {
    expect(totalPoints(all, 'auto')).toBe(10)
    expect(totalPoints(all, 'manual')).toBe(30)
    expect(totalPoints(all, 'none')).toBe(0)
  })
})

describe('pruneAnswers', () => {
  it('membuang pilihan yang sudah tidak tersedia', () => {
    expect(pruneAnswers(all, { a: ['Mungkin'], b: ['2'], c: ['teks'], z: ['x'] })).toEqual({
      b: ['2'],
      c: ['teks'],
    })
  })
})

describe('groupBySection', () => {
  it('menaruh soal tanpa bagian ke bagian pertama', () => {
    const groups = groupBySection(
      [git, { ...follow, section_id: 's2' }],
      [
        { id: 's1', title: 'Satu' },
        { id: 's2', title: 'Dua' },
      ],
    )
    expect(groups.map((g) => g.questions.map((q) => q.id))).toEqual([['a'], ['b']])
  })
})

describe('questionStats', () => {
  it('mengabaikan draf dan menghitung persentase dari yang menjawab', () => {
    const [choice, scale, text] = questionStats(all, [
      respondent('Ana', 'submitted', { a: ['Ya'], b: ['3'] }),
      respondent('Budi', 'graded', { a: ['Tidak'] }),
      respondent('Cici', 'graded', { a: ['Ya'], b: ['2'], c: ['cukup'] }),
      respondent('Dodi', 'draft', { a: ['Ya'] }),
    ])
    expect(choice?.answered).toBe(3)
    expect(choice?.counts[0]).toMatchObject({ count: 2, percent: 67, correct: true })
    expect(scale?.average).toBe(2.5)
    expect(text?.texts).toEqual([{ name: 'Cici', value: 'cukup' }])
  })
})

describe('groupByPhase', () => {
  it('mengurutkan fase menurut urutan tugas dan menjumlahkan bobot', () => {
    const task = (stage_label: string, sort_order: number, weight_percent: number) =>
      ({ stage_label, sort_order, weight_percent }) as BatchTask
    const groups = groupByPhase([
      task('Minggu 1-2', 2, 20),
      task('Seleksi Awal', 1, 10),
      task('minggu 1-2 ', 3, 5),
    ])
    expect(groups.map((g) => [g.label, g.weight])).toEqual([
      ['Seleksi Awal', 10],
      ['Minggu 1-2', 25],
    ])
  })
})
