import type { BatchTask, TalentTaskSubmission } from '../types'

export interface TaskSummary {
  total: number
  submitted: number
  graded: number
  averageScore: number | null
}

/** Ringkasan tugas satu batch, hanya dari kiriman yang benar-benar tersimpan. */
export function summarizeTasks(
  tasks: BatchTask[],
  submissions: TalentTaskSubmission[],
): TaskSummary {
  const ids = new Set(tasks.map((t) => t.id))
  const own = submissions.filter((s) => ids.has(s.task_id))
  const scores = own
    .filter((s) => s.status === 'graded')
    .map((s) => s.score)
    .filter((score): score is number => typeof score === 'number')
  return {
    total: tasks.length,
    submitted: own.filter((s) => s.status !== 'draft').length,
    graded: own.filter((s) => s.status === 'graded').length,
    averageScore: scores.length
      ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
      : null,
  }
}
