import { describe, expect, it } from 'vitest'

import type { BatchTask, TalentTaskSubmission } from '../types'
import { summarizeTasks } from './batch-progress'

const task = (id: string) => ({ id }) as BatchTask
const sub = (task_id: string, status: string, score?: number) =>
  ({ task_id, status, score }) as TalentTaskSubmission

describe('summarizeTasks', () => {
  it('tidak mengarang nilai saat belum ada yang dinilai', () => {
    expect(summarizeTasks([task('a'), task('b')], [sub('a', 'submitted')])).toEqual({
      total: 2,
      submitted: 1,
      graded: 0,
      averageScore: null,
    })
  })

  it('menghitung rata-rata hanya dari kiriman yang sudah dinilai, termasuk nilai 0', () => {
    const result = summarizeTasks(
      [task('a'), task('b'), task('c')],
      [
        sub('a', 'graded', 80),
        sub('b', 'graded', 0),
        sub('c', 'draft', 100),
        sub('x', 'graded', 9),
      ],
    )
    expect(result).toEqual({ total: 3, submitted: 2, graded: 2, averageScore: 40 })
  })
})
