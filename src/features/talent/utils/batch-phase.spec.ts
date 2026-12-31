import { describe, expect, it } from 'vitest'

import type { BatchSchedulePhaseKind } from '../types'
import { resolveBatchPhase } from './batch-phase'

const s = (phase_kind: BatchSchedulePhaseKind, title: string, from: string, to: string) => ({
  phase_kind,
  title,
  starts_at: `${from}T00:00:00+07:00`,
  ends_at: `${to}T23:59:59+07:00`,
  is_published: true,
})

const batch1 = [
  s('registration', 'Pendaftaran', '2026-12-26', '2027-01-30'),
  s('task', 'Seleksi', '2027-01-31', '2027-02-21'),
  s('announcement', 'Hasil seleksi', '2027-02-22', '2027-02-25'),
  s('learning', 'Kelas', '2027-03-17', '2027-04-11'),
  s('assessment', 'Evaluasi minggu 4', '2027-04-10', '2027-04-12'),
  s('learning', 'Proyek tim', '2027-04-13', '2027-05-08'),
  s('task', 'Sprint', '2027-04-14', '2027-05-07'),
  s('assessment', 'Asesmen akhir', '2027-05-10', '2027-05-29'),
  s('announcement', 'Kelulusan', '2027-05-30', '2027-06-02'),
]

describe('resolveBatchPhase', () => {
  it.each([
    ['2026-12-01', 'waiting', undefined, 'Pendaftaran'],
    ['2026-12-30', 'running', 'Pendaftaran', 'Hasil seleksi'],
    ['2027-02-01', 'running', 'Seleksi', 'Hasil seleksi'],
    ['2027-02-23', 'running', 'Hasil seleksi', 'Evaluasi minggu 4'],
    ['2027-03-01', 'waiting', undefined, 'Kelas'],
    ['2027-04-11', 'running', 'Evaluasi minggu 4', 'Asesmen akhir'],
    ['2027-04-20', 'running', 'Proyek tim', 'Asesmen akhir'],
    ['2027-06-01', 'running', 'Kelulusan', undefined],
    ['2027-07-01', 'finished', undefined, undefined],
  ])('%s: %s', (day, state, current, next) => {
    const phase = resolveBatchPhase(batch1, Date.parse(`${day}T09:00:00+07:00`))
    expect([phase.state, phase.current?.title, phase.next?.title]).toEqual([state, current, next])
  })

  it('mengabaikan jadwal draf dan batch tanpa jadwal', () => {
    expect(resolveBatchPhase([]).state).toBe('empty')
    const draft = batch1.map((x) => ({ ...x, is_published: false }))
    expect(resolveBatchPhase(draft).state).toBe('empty')
  })
})
