import { beforeEach, describe, expect, it } from 'vitest'

import {
  clearOnboardingDraft,
  extractIndonesianLocalDigits,
  formatIndonesianPhoneDisplay,
  loadOnboardingDraft,
  saveOnboardingDraft,
  toCanonicalIndonesianPhone,
  type TalentOnboardingFormValues,
} from './onboarding-draft'

const sampleValues: TalentOnboardingFormValues = {
  full_name: 'Rina Kusuma',
  whatsapp: '+6281234567890',
  city: 'Kabupaten Purbalingga, Jawa Tengah',
  background: 'non_tech',
  role_interest: 'solution_engineer',
  experience_summary: 'Admin operasional',
  device_specs: 'Laptop RAM 8GB',
  weekly_hours: 12,
  motivation: 'Ingin mengerjakan proyek nyata',
  portfolio_url: '',
  expected_rate_amount: '2500000',
  expected_rate_unit: 'per_project',
  rate_notes: 'Tertarik aplikasi web',
  is_age_18_plus: true,
  consent_selection_data: true,
  consent_client_sharing: false,
}

describe('onboarding draft persistence and phone helpers', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('saves, restores, and clears per-user onboarding drafts', () => {
    expect(loadOnboardingDraft('user-1')).toBeNull()

    saveOnboardingDraft('user-1', 3, sampleValues)
    const restored = loadOnboardingDraft('user-1')
    expect(restored?.step).toBe(3)
    expect(restored?.values.city).toBe('Kabupaten Purbalingga, Jawa Tengah')
    expect(loadOnboardingDraft('user-2')).toBeNull()

    clearOnboardingDraft('user-1')
    expect(loadOnboardingDraft('user-1')).toBeNull()
  })

  it('normalizes Indonesian +62 phone numbers cleanly', () => {
    expect(extractIndonesianLocalDigits('0812-3456-7890')).toBe('81234567890')
    expect(extractIndonesianLocalDigits('+62 812 3456 7890')).toBe('81234567890')
    expect(extractIndonesianLocalDigits('62081234567890')).toBe('81234567890')
    expect(formatIndonesianPhoneDisplay('081234567890')).toBe('+62 812-3456-7890')
    expect(toCanonicalIndonesianPhone('081234567890')).toBe('+6281234567890')
  })
})
