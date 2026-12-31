import { describe, expect, it } from 'vitest'

import type { MyTalentApplication, PublicTalentBatch, TalentApplicationStatus } from '../types'
import { extractShortBatchLabel, resolveBatchEntry } from './useTalentBatchContext'

const baseBatch1: PublicTalentBatch = {
  id: 'batch-1',
  slug: 'batch-1-zero-to-project',
  title: 'Bootcamp Zero to Project: Freelance Solution Engineering - Batch 1',
  description: '',
  status: 'closed',
  capacity: 20,
}

const baseBatch2: PublicTalentBatch = {
  id: 'batch-2',
  slug: 'batch-2-zero-to-project',
  title: 'Bootcamp Zero to Project: Freelance Solution Engineering - Batch 2',
  description: '',
  status: 'open',
  capacity: 25,
}

const baseApp: MyTalentApplication = {
  id: 'app-1',
  batch_id: 'batch-1',
  batch_slug: baseBatch1.slug,
  batch_title: baseBatch1.title,
  full_name: 'Budi Santoso',
  email: 'budi@example.com',
  whatsapp: '+6281234567890',
  city: 'Kota Bandung, Jawa Barat',
  background: 'non_tech',
  experience_summary: '',
  role_interest: 'solution_engineer',
  device_specs: 'Laptop i5 16GB',
  weekly_hours: 12,
  motivation: 'Ingin bergabung',
  portfolio_url: '',
  expected_rate_amount: 2500000,
  expected_rate_unit: 'per_project',
  rate_notes: '',
  is_age_18_plus: true,
  consent_selection_data: true,
  consent_selection_at: '2026-12-26T00:00:00Z',
  consent_client_sharing: false,
  status: 'rejected',
  status_label: 'Belum Diterima',
  level_result: '',
  access: { material_phases: [], task_phases: [], can_submit: false, forum: 'official' },
  created_at: '2026-12-26T00:00:00Z',
  updated_at: '2026-12-26T00:00:00Z',
}

describe('useTalentBatchContext state machine (Scenario B)', () => {
  it('extracts short batch labels cleanly', () => {
    expect(extractShortBatchLabel(baseBatch1.title, baseBatch1.slug)).toBe('Batch 1')
    expect(extractShortBatchLabel(baseBatch2.title, baseBatch2.slug)).toBe('Batch 2')
  })

  it('marks closed + rejected Batch 1 as read-only permanent history', () => {
    const entry = resolveBatchEntry(baseBatch1, baseApp)
    expect(entry.mode).toBe('history_failed')
    expect(entry.badgeLabel).toBe('Belum Diterima')
    expect(entry.isHistory).toBe(true)
    expect(entry.isProgramReadOnly).toBe(true)
    expect(entry.canEnroll).toBe(false)
  })

  it('marks open + unenrolled Batch 2 as locked with Enroll CTA', () => {
    const entry = resolveBatchEntry(baseBatch2, null)
    expect(entry.mode).toBe('locked_unenrolled')
    expect(entry.badgeLabel).toBe('Pendaftaran Dibuka')
    expect(entry.canEnroll).toBe(true)
    expect(entry.isProgramLocked).toBe(true)
    expect(entry.isHistory).toBe(false)
  })

  it('memakai label status dari server, bukan label buatan sendiri', () => {
    const entryFor = (status: TalentApplicationStatus, status_label: string, batch = baseBatch2) =>
      resolveBatchEntry(batch, { ...baseApp, batch_id: batch.id, status, status_label })

    expect(entryFor('registered', 'Terdaftar')).toMatchObject({
      mode: 'pending',
      badgeLabel: 'Terdaftar',
      isProgramLocked: false,
      canEnroll: false,
    })
    expect(entryFor('accepted', 'Diterima')).toMatchObject({
      mode: 'active',
      badgeLabel: 'Diterima',
      isHistory: false,
    })
    expect(entryFor('graduated', 'Lulus')).toMatchObject({ badgeLabel: 'Lulus', isHistory: true })
  })

  it('batch yang ditutup tidak mengubah Diterima menjadi Lulus', () => {
    const entry = resolveBatchEntry(baseBatch1, {
      ...baseApp,
      status: 'accepted',
      status_label: 'Diterima',
    })
    expect(entry).toMatchObject({ badgeLabel: 'Diterima', isHistory: true })
  })
})
