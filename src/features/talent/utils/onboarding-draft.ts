import type { TalentBackground, TalentRateUnit, TalentRoleInterest } from '../types'

export interface TalentOnboardingFormValues {
  full_name: string
  whatsapp: string
  city: string
  background: TalentBackground
  role_interest: TalentRoleInterest
  experience_summary: string
  device_specs: string
  weekly_hours: number
  motivation: string
  portfolio_url: string
  expected_rate_amount: string
  expected_rate_unit: TalentRateUnit
  rate_notes: string
  is_age_18_plus: boolean
  consent_selection_data: boolean
  consent_client_sharing: boolean
}

export interface TalentOnboardingDraft {
  step: number
  updatedAt: string
  values: Partial<TalentOnboardingFormValues>
}

const DRAFT_KEY_PREFIX = 'zyad.talent.onboarding.draft:'

function draftStorageKey(userKey: string): string {
  return `${DRAFT_KEY_PREFIX}${userKey || 'anonymous'}`
}

export function loadOnboardingDraft(userKey: string): TalentOnboardingDraft | null {
  try {
    const raw = localStorage.getItem(draftStorageKey(userKey))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<TalentOnboardingDraft>
    if (!parsed || typeof parsed !== 'object' || typeof parsed.values !== 'object') return null
    const step =
      typeof parsed.step === 'number' && parsed.step >= 1 && parsed.step <= 4 ? parsed.step : 1
    return {
      step,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      values: parsed.values ?? {},
    }
  } catch {
    return null
  }
}

export function saveOnboardingDraft(
  userKey: string,
  step: number,
  values: TalentOnboardingFormValues,
): TalentOnboardingDraft {
  const draft: TalentOnboardingDraft = {
    step: Math.min(4, Math.max(1, step)),
    updatedAt: new Date().toISOString(),
    values: { ...values },
  }
  try {
    localStorage.setItem(draftStorageKey(userKey), JSON.stringify(draft))
  } catch {
    // Ignore storage quota/private mode errors cleanly.
  }
  return draft
}

export function clearOnboardingDraft(userKey: string): void {
  try {
    localStorage.removeItem(draftStorageKey(userKey))
  } catch {
    // Ignore storage errors cleanly.
  }
}

/** Strips leading 0 / 62 / +62 and non-digits to produce the local Indonesian subscriber number. */
export function extractIndonesianLocalDigits(raw: string): string {
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('62')) {
    digits = digits.slice(2)
  }
  while (digits.startsWith('0')) {
    digits = digits.slice(1)
  }
  return digits.slice(0, 14)
}

/** Formats local Indonesian digits as "+62 812-3456-7890" for clean visual confirmation. */
export function formatIndonesianPhoneDisplay(localDigits: string): string {
  const clean = extractIndonesianLocalDigits(localDigits)
  if (!clean) return ''
  const parts: string[] = []
  if (clean.length <= 3) {
    parts.push(clean)
  } else if (clean.length <= 7) {
    parts.push(clean.slice(0, 3), clean.slice(3))
  } else {
    parts.push(clean.slice(0, 3), clean.slice(3, 7), clean.slice(7))
  }
  return `+62 ${parts.join('-')}`
}

/** Converts local digits to canonical "+628..." stored in the backend. */
export function toCanonicalIndonesianPhone(raw: string): string {
  const clean = extractIndonesianLocalDigits(raw)
  return clean ? `+62${clean}` : ''
}
