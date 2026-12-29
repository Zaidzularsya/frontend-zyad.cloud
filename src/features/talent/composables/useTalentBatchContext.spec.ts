import { describe, expect, it } from 'vitest'

import type { MyTalentApplication, PublicTalentBatch } from '../types'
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
    expect(entry.badgeLabel).toBe('Ditutup / Tidak Lolos')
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

  it('unlocks Batch 2 once enrolled (registered -> pending, accepted -> active)', () => {
    const pending = resolveBatchEntry(baseBatch2, {
      ...baseApp,
      id: 'app-2',
      batch_id: 'batch-2',
      status: 'registered',
    })
    expect(pending.mode).toBe('pending')
    expect(pending.badgeLabel).toBe('Menunggu Verifikasi')
    expect(pending.isProgramLocked).toBe(false)
    expect(pending.canEnroll).toBe(false)

    const active = resolveBatchEntry(baseBatch2, {
      ...baseApp,
      id: 'app-2',
      batch_id: 'batch-2',
      status: 'accepted',
    })
    expect(active.mode).toBe('active')
    expect(active.badgeLabel).toBe('Aktif')
    expect(active.isProgramLocked).toBe(false)
  })
})
