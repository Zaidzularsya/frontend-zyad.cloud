import { reactive } from 'vue'

// Keahlian dan karya mandiri yang diketik peserta. Hanya tersimpan di browser ini, belum ada API-nya.

export type SkillCategory = 'engineering' | 'qa_ops'
export type SkillMastery = 'Dasar' | 'Menengah' | 'Mahir'

export interface TalentSkillItem {
  id: string
  name: string
  category: SkillCategory
  mastery: SkillMastery
}

export interface PortfolioCaseStudy {
  id: string
  period: string
  roleLabel: string
  title: string
  problemSummary: string
  solutionSummary: string
  stack: string[]
  repoUrl: string
  liveUrl: string
}

interface PersistedCareerState {
  skills: TalentSkillItem[]
  portfolioItems: PortfolioCaseStudy[]
}

export const RECOMMENDED_ZYAD_STACK: ReadonlyArray<{
  name: string
  category: SkillCategory
  defaultMastery: SkillMastery
}> = [
  { name: 'Nuxt 3 / Vue 3', category: 'engineering', defaultMastery: 'Menengah' },
  { name: 'Docker & VPS Linux', category: 'qa_ops', defaultMastery: 'Dasar' },
  { name: 'REST API Design', category: 'engineering', defaultMastery: 'Menengah' },
  { name: 'Playwright E2E', category: 'qa_ops', defaultMastery: 'Menengah' },
  { name: 'Postman & API Testing', category: 'qa_ops', defaultMastery: 'Menengah' },
  { name: 'Bug Triage & QA Matrix', category: 'qa_ops', defaultMastery: 'Mahir' },
  { name: 'PostgreSQL & Indexing', category: 'engineering', defaultMastery: 'Menengah' },
  { name: 'TypeScript', category: 'engineering', defaultMastery: 'Menengah' },
]

let loadedUserKey = ''

export const careerState = reactive<PersistedCareerState>({ skills: [], portfolioItems: [] })

const LEGACY_PREFIX = 'zyad_talent_career_v1:'

function storageKey(userId?: string): string {
  return `zyad_talent_career_v2:${userId || 'guest'}`
}

// v1 mencampur isian peserta dengan data contoh (id sk-1..sk-7, pf-1, pf-2) serta kontrak dan
// rekening yang tidak pernah terkirim ke server. Hanya isian peserta yang dibawa ke v2.
export function migrateLegacyCareer(raw: string): PersistedCareerState {
  const old = JSON.parse(raw) as Partial<{
    skills: TalentSkillItem[]
    portfolioItems: (PortfolioCaseStudy & { source?: string })[]
  }>
  return {
    skills: (old.skills ?? []).filter((s) => !/^sk-[1-7]$/.test(s.id)),
    portfolioItems: (old.portfolioItems ?? [])
      .filter((p) => p.source === 'karya_mandiri')
      .map((p) => ({
        id: p.id,
        period: p.period,
        roleLabel: p.roleLabel,
        title: p.title,
        problemSummary: p.problemSummary,
        solutionSummary: p.solutionSummary,
        stack: p.stack,
        repoUrl: p.repoUrl,
        liveUrl: p.liveUrl,
      })),
  }
}

export function ensureCareerStateLoaded(userId?: string): void {
  const key = storageKey(userId)
  if (loadedUserKey === key) return
  loadedUserKey = key
  Object.assign(careerState, { skills: [], portfolioItems: [] })

  try {
    const legacyKey = LEGACY_PREFIX + (userId || 'guest')
    const legacy = window.localStorage.getItem(legacyKey)
    const raw = window.localStorage.getItem(key)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedCareerState>
      if (Array.isArray(parsed.skills)) careerState.skills = parsed.skills
      if (Array.isArray(parsed.portfolioItems)) careerState.portfolioItems = parsed.portfolioItems
    } else if (legacy) {
      Object.assign(careerState, migrateLegacyCareer(legacy))
      persistCareerState(userId)
    }
    if (legacy) window.localStorage.removeItem(legacyKey)
  } catch {
    // Data rusak atau storage diblokir: mulai dari daftar kosong.
  }
}

export function persistCareerState(userId?: string): boolean {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(careerState))
    return true
  } catch {
    return false
  }
}

export function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat('id-ID').format(Math.max(0, Math.round(amount)))}`
}
