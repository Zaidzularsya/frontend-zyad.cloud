import { describe, expect, it } from 'vitest'

import type { Deal } from '@/features/crm/deals/api/deals.api'
import {
  computePipelineSummary,
  daysInCurrentStage,
  defaultBeginnerStages,
  formatDaysInStage,
  ownerInitials,
  resolveStageTheme,
} from '@/features/crm/deals/utils/pipeline-ux'

function makeDeal(over: Partial<Deal> = {}): Deal {
  return {
    id: 'd1',
    pipeline_id: 'p1',
    stage_id: 's1',
    title: 'Paket Internet Kantor',
    value: '2500000',
    currency: 'IDR',
    status: 'open',
    created_at: '2026-12-18T02:00:00Z',
    updated_at: '2026-12-18T02:00:00Z',
    ...over,
  }
}

describe('pipeline-ux helpers', () => {
  it('resolveStageTheme memetakan stage won, lost, dan kata kunci tahap terbuka dengan tepat', () => {
    expect(resolveStageTheme({ name: 'Menang', is_won: true, is_lost: false }).kind).toBe('won')
    expect(resolveStageTheme({ name: 'Kalah', is_won: false, is_lost: true }).kind).toBe('lost')
    expect(resolveStageTheme({ name: 'Proposal', is_won: false, is_lost: false }).kind).toBe(
      'proposal',
    )
    expect(resolveStageTheme({ name: 'Negosiasi', is_won: false, is_lost: false }).kind).toBe(
      'negotiation',
    )
    expect(resolveStageTheme({ name: 'Kontak', is_won: false, is_lost: false }).kind).toBe(
      'contact',
    )
  })

  it('defaultBeginnerStages menghasilkan 6 tahap realistis dari Prospek hingga Menang dan Kalah', () => {
    const stages = defaultBeginnerStages()
    expect(stages.map((s) => s.name)).toEqual([
      'Prospek',
      'Kontak',
      'Proposal',
      'Negosiasi',
      'Menang',
      'Kalah',
    ])
    expect(stages.find((s) => s.is_won)?.name).toBe('Menang')
    expect(stages.find((s) => s.is_lost)?.name).toBe('Kalah')
  })

  it('menghitung lama di stage dan memformatnya dengan jelas', () => {
    const now = new Date('2026-12-23T02:00:00Z')
    expect(daysInCurrentStage(makeDeal({ updated_at: '2026-12-23T00:00:00Z' }), now)).toBe(0)
    expect(daysInCurrentStage(makeDeal({ updated_at: '2026-12-18T02:00:00Z' }), now)).toBe(5)
    expect(formatDaysInStage(0)).toBe('Hari ini')
    expect(formatDaysInStage(1)).toBe('1 hari')
    expect(formatDaysInStage(5)).toBe('5 hari')
  })

  it('computePipelineSummary menghitung total peluang, nilai pipeline, menang bulan ini, win rate, dan rata-rata lama di stage', () => {
    const now = new Date('2026-12-23T02:00:00Z')
    const openDeals = [
      makeDeal({ id: 'o1', value: '3000000', updated_at: '2026-12-21T02:00:00Z' }),
      makeDeal({ id: 'o2', value: '2000000', updated_at: '2026-12-19T02:00:00Z' }),
    ]
    const wonDeals = [
      makeDeal({ id: 'w1', status: 'won', value: '4000000', updated_at: '2026-12-10T02:00:00Z' }),
      makeDeal({ id: 'w2', status: 'won', value: '1500000', updated_at: '2026-11-15T02:00:00Z' }),
    ]

    const result = computePipelineSummary({
      openDeals,
      openTotal: 2,
      wonDeals,
      wonTotal: 2,
      lostTotal: 2,
      now,
    })

    expect(result.totalDeals).toBe(6)
    expect(result.openCount).toBe(2)
    expect(result.openPipelineValue).toBe(5000000)
    expect(result.wonThisMonthCount).toBe(1)
    expect(result.wonThisMonthValue).toBe(4000000)
    expect(result.winRatePercent).toBe(50)
    expect(result.avgDaysInStage).toBe(3)
  })

  it('ownerInitials membentuk inisial dengan aman', () => {
    expect(ownerInitials('Rina Kusuma')).toBe('RK')
    expect(ownerInitials('Budi')).toBe('B')
    expect(ownerInitials(undefined)).toBe('?')
  })
})
