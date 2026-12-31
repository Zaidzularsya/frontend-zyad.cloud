import { describe, expect, it } from 'vitest'

import type { StatusOption, TalentApplicationStatus } from '../types'
import { commonNextOptions } from './status-options'

const opt = (status: TalentApplicationStatus, takes_seat = false): StatusOption => ({
  status,
  level_result: '',
  label: status,
  takes_seat,
  seats_full: false,
})
const app = (next_options: StatusOption[], seats_taken = 0, batch_id = 'b1') => ({
  batch_id,
  next_options,
  seats_taken,
  batch_capacity: 20,
})

const invited = [opt('accepted', true), opt('waitlisted'), opt('rejected'), opt('withdrawn')]
const waitlisted = [opt('accepted', true), opt('rejected'), opt('withdrawn')]
const accepted = [opt('project'), opt('listener'), opt('withdrawn')]

describe('commonNextOptions', () => {
  it('hanya menawarkan langkah yang sah untuk semua orang yang dipilih', () => {
    expect(commonNextOptions([app(invited), app(waitlisted)]).map((o) => o.status)).toEqual([
      'accepted',
      'rejected',
      'withdrawn',
    ])
    expect(commonNextOptions([app(invited), app(accepted)]).map((o) => o.status)).toEqual([
      'withdrawn',
    ])
    expect(commonNextOptions([app(invited), app([])])).toEqual([])
    expect(commonNextOptions([])).toEqual([])
  })

  it('membedakan Lulus L1 dan L2', () => {
    const l1: StatusOption = { ...opt('graduated'), level_result: 'L1' }
    const l2: StatusOption = { ...opt('graduated'), level_result: 'L2' }
    expect(commonNextOptions([app([l1, l2]), app([l2])])).toEqual([l2])
  })

  it('menandai kursi penuh menurut jumlah orang yang masuk per batch', () => {
    const seatsFull = (apps: Parameters<typeof commonNextOptions>[0]) =>
      commonNextOptions(apps).find((o) => o.status === 'accepted')?.seats_full
    expect(seatsFull([app(invited, 18), app(invited, 18)])).toBe(false)
    expect(seatsFull([app(invited, 19), app(invited, 19)])).toBe(true)
    expect(seatsFull([app(invited, 19), app(invited, 19, 'b2')])).toBe(false)
  })
})
