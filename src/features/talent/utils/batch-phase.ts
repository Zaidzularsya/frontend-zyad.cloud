import type { BatchSchedule, BatchSchedulePhaseKind } from '../types'

type PhaseSchedule = Pick<
  BatchSchedule,
  'phase_kind' | 'title' | 'starts_at' | 'ends_at' | 'is_published'
>

export interface BatchPhase<T extends PhaseSchedule = PhaseSchedule> {
  state: 'empty' | 'running' | 'waiting' | 'finished'
  current: T | null
  /** Titik keputusan berikutnya, atau jadwal berikutnya bila tidak ada kegiatan berjalan. */
  next: T | null
}

// Bila beberapa jadwal berjalan bersamaan, yang menuntut keputusan didahulukan.
const PRIORITY: BatchSchedulePhaseKind[] = [
  'announcement',
  'assessment',
  'registration',
  'learning',
  'task',
  'custom',
]

const isDecision = (s: PhaseSchedule) =>
  s.phase_kind === 'announcement' || s.phase_kind === 'assessment'

/** Fase batch dibaca dari jadwalnya, tidak pernah diisi tangan. */
export function resolveBatchPhase<T extends PhaseSchedule>(
  schedules: readonly T[],
  now: number = Date.now(),
): BatchPhase<T> {
  const list = schedules
    .filter((s) => s.is_published)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
  if (list.length === 0) return { state: 'empty', current: null, next: null }

  const running = list
    .filter((s) => Date.parse(s.starts_at) <= now && now <= Date.parse(s.ends_at))
    .sort((a, b) => PRIORITY.indexOf(a.phase_kind) - PRIORITY.indexOf(b.phase_kind))
  const upcoming = list.filter((s) => Date.parse(s.starts_at) > now)
  if (running[0]) {
    return { state: 'running', current: running[0], next: upcoming.find(isDecision) ?? null }
  }
  if (upcoming[0]) return { state: 'waiting', current: null, next: upcoming[0] }
  return { state: 'finished', current: null, next: null }
}
