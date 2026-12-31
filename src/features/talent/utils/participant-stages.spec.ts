import { describe, expect, it } from 'vitest'

import { APPLICATION_STATUS_GROUPS, APPLICATION_STATUS_META } from '../constants'
import type { TalentApplicationStatus } from '../types'
import { participantStages } from './participant-stages'

const states = (s: TalentApplicationStatus) => participantStages(s).map((x) => x.state)
const all = Object.keys(APPLICATION_STATUS_META) as TalentApplicationStatus[]

describe('participantStages', () => {
  it('mengikuti status, bukan progres modul atau tugas', () => {
    expect(states('registered')[0]).toBe('current')
    expect(states('accepted')).toEqual(['done', 'current', 'upcoming', 'upcoming'])
    expect(states('project')).toEqual(['done', 'done', 'current', 'upcoming'])
    expect(states('listener')[2]).toBe('skipped')
  })

  it('hanya Lulus yang menyelesaikan semua tahap', () => {
    expect(all.filter((s) => states(s).every((x) => x === 'done'))).toEqual(['graduated'])
  })

  it('setiap status ada di tepat satu kelompok halaman Pendaftar', () => {
    expect(APPLICATION_STATUS_GROUPS.flatMap((g) => g.statuses).sort()).toEqual([...all].sort())
  })
})
