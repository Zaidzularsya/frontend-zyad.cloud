import { reactive } from 'vue'

// ============================================================================
// SHARED REACTIVE CAREER & PROFILE STORE (CROSS-SYNCED ACROSS ALL 8 PAGES)
// Changes to Skills, Portfolio, Bank Account, Interests, and SPK Contracts
// immediately reflect across Portfolio, Projects, Contracts, and Payout pages.
// ============================================================================

export type SkillCategory = 'engineering' | 'qa_ops'
export type SkillMastery = 'Dasar' | 'Menengah' | 'Mahir'

export interface TalentSkillItem {
  id: string
  name: string
  category: SkillCategory
  mastery: SkillMastery
}

export type PortfolioSource = 'proyek_internal' | 'gerbang_evaluasi' | 'karya_mandiri'

export interface PortfolioCaseStudy {
  id: string
  source: PortfolioSource
  period: string
  roleLabel: string
  qaScore: number | null
  title: string
  problemSummary: string
  solutionSummary: string
  highlights: string[]
  stack: string[]
  repoUrl: string
  liveUrl: string
  isPublic: boolean
}

export type ContractAssignmentStatus = 'lulus_cair' | 'review_qa' | 'berjalan'
export type SpkStatus = 'Ditandatangani Digital' | 'Menunggu Tanda Tangan'

export interface ProjectContractRecord {
  id: string
  code: string
  spkNumber: string
  projectTitle: string
  period: string
  roleLabel: string
  status: ContractAssignmentStatus
  spkStatus: SpkStatus
  signedAt: string | null
  compensationAmount: number
  paidAt: string | null
  qaScore: number | null
  mentorEvaluation: string
}

export interface BankAccountInfo {
  bankName: string
  accountNumber: string
  accountHolder: string
  npwpOrNik: string
  verified: boolean
  updatedAt: string | null
}

interface PersistedCareerState {
  skills: TalentSkillItem[]
  portfolioItems: PortfolioCaseStudy[]
  projectInterests: string[]
  contracts: ProjectContractRecord[]
  bankAccount: BankAccountInfo
}

export const INDONESIAN_BANKS = [
  'BCA',
  'Bank Mandiri',
  'BNI',
  'BRI',
  'BSI (Bank Syariah Indonesia)',
  'CIMB Niaga',
  'Bank Jago',
  'Bank Permata',
  'OCBC NISP',
] as const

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

function defaultCareerState(): PersistedCareerState {
  return {
    skills: [
      { id: 'sk-1', name: 'Vue 3 & TypeScript', category: 'engineering', mastery: 'Mahir' },
      { id: 'sk-2', name: 'PostgreSQL & Desain ERD', category: 'engineering', mastery: 'Menengah' },
      {
        id: 'sk-3',
        name: 'REST API & Integrasi Webhook',
        category: 'engineering',
        mastery: 'Menengah',
      },
      {
        id: 'sk-4',
        name: 'Git Workflow & Pull Request',
        category: 'engineering',
        mastery: 'Mahir',
      },
      {
        id: 'sk-5',
        name: 'Test Plan & Acceptance Matrix',
        category: 'qa_ops',
        mastery: 'Menengah',
      },
      {
        id: 'sk-6',
        name: 'Playwright E2E & Responsive QA',
        category: 'qa_ops',
        mastery: 'Menengah',
      },
      { id: 'sk-7', name: 'Observability & Bug Triage', category: 'qa_ops', mastery: 'Dasar' },
    ],
    portfolioItems: [
      {
        id: 'pf-1',
        source: 'proyek_internal',
        period: 'Batch 1 · Apr 2027',
        roleLabel: 'Solution Engineer (SA & Builder)',
        qaScore: 92,
        title: 'Portal Monitoring Tiket Gangguan & SLA Pelanggan ISP',
        problemSummary:
          'Tim operasional NOC kesulitan melacak tiket gangguan yang mendekati batas SLA 4 jam kerja karena data tersebar di chat dan spreadsheet manual.',
        solutionSummary:
          'Merancang skema relasional PostgreSQL 3NF, endpoint REST API tervalidasi, serta tampilan antrean eskalasi real-time yang responsif di desktop maupun mobile.',
        highlights: [
          'Lulus uji QA lintas breakpoint (375px & 1440px) tanpa temuan bug kritis',
          'Query daftar tiket prioritas teroptimasi dengan partial index (Index Scan)',
          'Dokumentasi alur eskalasi dan handover lengkap untuk tim operasional',
        ],
        stack: ['TypeScript', 'Vue 3', 'PostgreSQL', 'REST API'],
        repoUrl: 'https://github.com/nadia-kusuma/isp-sla-ticket-portal',
        liveUrl: 'https://demo-sla-portal.zyad.online',
        isPublic: true,
      },
      {
        id: 'pf-2',
        source: 'gerbang_evaluasi',
        period: 'Batch 1 · Mar 2027',
        roleLabel: 'Solution Engineer (SA & Builder)',
        qaScore: 88,
        title: 'Desain ERD, 10 Query Analitik SQL & Mini CRUD Manajemen Klien',
        problemSummary:
          'Kebutuhan pelaporan performa penyelesaian tiket mingguan dan status tagihan klien tanpa memicu beban query lambat pada database.',
        solutionSummary:
          'Menyusun migrasi SQL ternormalisasi, 10 query agregasi dan window function teruji EXPLAIN ANALYZE, serta modul CRUD lengkap dengan penanganan error validasi.',
        highlights: [
          'Seluruh 10 query analitik terverifikasi valid di PostgreSQL 18',
          'Menangani empty, loading, dan error state secara konsisten di UI',
        ],
        stack: ['PostgreSQL', 'SQL Indexing', 'Tailwind CSS', 'REST API'],
        repoUrl: 'https://github.com/nadia-kusuma/gerbang-minggu-4-erd-crud',
        liveUrl: 'https://crud-mini-demo.zyad.online',
        isPublic: true,
      },
    ],
    projectInterests: [],
    contracts: [
      {
        id: 'ctr-1',
        code: 'PRJ-2027-01',
        spkNumber: 'SPK/ZYAD/TLT/2027/014',
        projectTitle: 'Portal Monitoring Tiket Gangguan & SLA Pelanggan ISP (Proyek Internal)',
        period: 'Apr 2027',
        roleLabel: 'Solution Engineer (SA & Builder)',
        status: 'lulus_cair',
        spkStatus: 'Ditandatangani Digital',
        signedAt: '12 Apr 2027',
        compensationAmount: 3500000,
        paidAt: '30 Apr 2027',
        qaScore: 92,
        mentorEvaluation:
          'Arsitektur tabel rapi, seluruh skenario edge case QA terpenuhi, dan modul langsung dapat dipakai oleh tim operasional internal.',
      },
      {
        id: 'ctr-2',
        code: 'PRJ-2027-03',
        spkNumber: 'SPK/ZYAD/TLT/2027/029',
        projectTitle: 'Automasi Laporan Rekonsiliasi & Notifikasi Tagihan Klien',
        period: 'Mei 2027',
        roleLabel: 'Solution Engineer (SA & Builder)',
        status: 'review_qa',
        spkStatus: 'Ditandatangani Digital',
        signedAt: '05 Mei 2027',
        compensationAmount: 4250000,
        paidAt: null,
        qaScore: null,
        mentorEvaluation:
          'Deliverable utama sudah diterima; sedang menjalani verifikasi skenario negatif dan uji kelayakan QA akhir.',
      },
      {
        id: 'ctr-3',
        code: 'PRJ-2027-05',
        spkNumber: 'SPK/ZYAD/TLT/2027/041',
        projectTitle: 'Audit Responsivitas Mobile & Test Suite E2E Portal Klien',
        period: 'Jun 2027',
        roleLabel: 'QA (Quality Assurance)',
        status: 'berjalan',
        spkStatus: 'Menunggu Tanda Tangan',
        signedAt: null,
        compensationAmount: 2750000,
        paidAt: null,
        qaScore: null,
        mentorEvaluation:
          'Menunggu persetujuan SPK digital untuk memulai sprint pengujian E2E bersama tim Solution Engineer.',
      },
    ],
    bankAccount: {
      bankName: 'BCA',
      accountNumber: '5210489384',
      accountHolder: 'Nadia Kusuma',
      npwpOrNik: '',
      verified: true,
      updatedAt: '27 Des 2026',
    },
  }
}

let loadedUserKey = ''

export const careerState = reactive<PersistedCareerState>(defaultCareerState())

function storageKey(userId?: string): string {
  return `zyad_talent_career_v1:${userId || 'guest'}`
}

export function ensureCareerStateLoaded(userId?: string, defaultHolderName?: string): void {
  const key = storageKey(userId)
  if (loadedUserKey === key) return
  loadedUserKey = key

  const defaults = defaultCareerState()
  if (defaultHolderName && defaults.bankAccount.accountHolder === 'Nadia Kusuma') {
    defaults.bankAccount.accountHolder = defaultHolderName
  }

  if (typeof window === 'undefined') {
    Object.assign(careerState, defaults)
    return
  }

  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) {
      Object.assign(careerState, defaults)
      return
    }
    const parsed = JSON.parse(raw) as Partial<PersistedCareerState>
    careerState.skills = Array.isArray(parsed.skills) ? parsed.skills : defaults.skills
    careerState.portfolioItems = Array.isArray(parsed.portfolioItems)
      ? parsed.portfolioItems
      : defaults.portfolioItems
    careerState.projectInterests = Array.isArray(parsed.projectInterests)
      ? parsed.projectInterests
      : defaults.projectInterests
    careerState.contracts = Array.isArray(parsed.contracts) ? parsed.contracts : defaults.contracts
    careerState.bankAccount =
      parsed.bankAccount && typeof parsed.bankAccount === 'object'
        ? { ...defaults.bankAccount, ...parsed.bankAccount }
        : defaults.bankAccount
  } catch {
    Object.assign(careerState, defaults)
  }
}

export function persistCareerState(userId?: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      storageKey(userId),
      JSON.stringify({
        skills: careerState.skills,
        portfolioItems: careerState.portfolioItems,
        projectInterests: careerState.projectInterests,
        contracts: careerState.contracts,
        bankAccount: careerState.bankAccount,
      }),
    )
  } catch {
    // Ignore storage quota errors
  }
}

export function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat('id-ID').format(Math.max(0, Math.round(amount)))}`
}

export function maskAccountNumber(num: string): string {
  const digits = num.replace(/[^\d]/g, '')
  if (digits.length <= 4) return digits || 'Belum diatur'
  return `${'•'.repeat(Math.min(6, digits.length - 4))}${digits.slice(-4)}`
}

export function toPublicSlug(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'talent-zyad'
}
