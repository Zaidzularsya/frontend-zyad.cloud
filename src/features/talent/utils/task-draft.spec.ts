import { describe, expect, it } from 'vitest'

import type { BatchTask, QuestionnaireQuestion } from '../types'
import {
  draftFromTask,
  draftToPayload,
  duplicateDraft,
  renameOption,
  weightByRole,
} from './task-draft'

const quiz = {
  id: 't1',
  kind: 'questionnaire',
  title: 'Kuis',
  stage_label: '',
  description: '',
  role_scope: 'all',
  deliverable: '',
  qa_criteria: '',
  weight_percent: 10,
  due_at: '2027-02-21T00:00:00Z',
  sort_order: 1,
  is_published: true,
  config: {
    closed: true,
    sections: [
      { id: 's1', title: 'A' },
      { id: 's2', title: 'B' },
    ],
  },
  questions: [
    { id: 'q2', section_id: 's2', question: 'dua', type: 'text', required: true },
    { id: 'q1', section_id: 's1', question: 'satu', type: 'text', required: true },
  ],
} as unknown as BatchTask

describe('draft kuesioner', () => {
  it('mengirim soal menurut urutan bagian dan menjaga tenggat yang tidak diubah', () => {
    const payload = draftToPayload(draftFromTask(quiz))
    expect(payload.questions.map((q) => q.id)).toEqual(['q1', 'q2'])
    expect(payload.due_at).toBe('2027-02-21T00:00:00Z')
  })

  it('memakai akhir hari WIB untuk tenggat baru', () => {
    const draft = draftFromTask(quiz)
    draft.due_date = '2027-03-01'
    expect(draftToPayload(draft).due_at).toBe('2027-03-01T23:59:59+07:00')
  })

  it('salinan menjadi draf baru tanpa mengubah sumber', () => {
    const copy = duplicateDraft(quiz, 9)
    expect(copy).toMatchObject({ id: '', is_published: false, sort_order: 9 })
    expect(copy.config.closed).toBe(false)
    expect(quiz.config.closed).toBe(true)
  })
})

describe('renameOption', () => {
  it('memperbarui kunci jawaban dan syarat tampil', () => {
    const questions: QuestionnaireQuestion[] = [
      {
        id: 'a',
        question: 'x',
        type: 'single_choice',
        required: true,
        options: ['Ya', 'Tidak'],
        correct: ['Ya'],
      },
      {
        id: 'b',
        question: 'y',
        type: 'text',
        required: false,
        show_if: { question_id: 'a', operator: 'equals', value: 'Ya' },
      },
    ]
    renameOption(questions, 'a', 0, 'Pernah')
    expect(questions[0]?.correct).toEqual(['Pernah'])
    expect(questions[1]?.show_if?.value).toBe('Pernah')
  })
})

describe('weightByRole', () => {
  it('memisahkan total bila ada tugas khusus peran', () => {
    expect(weightByRole([{ role_scope: 'all', weight_percent: 40 }])).toHaveLength(1)
    expect(
      weightByRole([
        { role_scope: 'all', weight_percent: 40 },
        { role_scope: 'solution_engineer', weight_percent: 60 },
        { role_scope: 'qa', weight_percent: 50 },
      ]).map((r) => r.total),
    ).toEqual([100, 90])
  })
})
