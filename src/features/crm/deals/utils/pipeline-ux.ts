import type { Deal } from '@/features/crm/deals/api/deals.api'
import type { PipelineStage, StageInput } from '@/features/crm/pipelines/api/pipelines.api'

export type CrmTermKey =
  | 'pipeline'
  | 'stage'
  | 'deal'
  | 'prospek'
  | 'negosiasi'
  | 'winRate'
  | 'probabilitas'

export interface CrmTermDefinition {
  title: string
  summary: string
  example: string
}

export const CRM_GLOSSARY: Record<CrmTermKey, CrmTermDefinition> = {
  pipeline: {
    title: 'Sales Pipeline (Alur Penjualan)',
    summary:
      'Peta visual yang menunjukkan perjalanan calon pelanggan dari baru tertarik sampai resmi membeli.',
    example: 'Contoh urutan: Prospek -> Kontak -> Proposal -> Negosiasi -> Menang/Kalah.',
  },
  stage: {
    title: 'Tahap (Stage)',
    summary:
      'Langkah konkret di dalam alur penjualan. Setiap kartu digeser ke tahap berikutnya saat progres maju.',
    example: 'Jika penawaran harga sudah dikirim, geser peluang ke tahap Proposal.',
  },
  deal: {
    title: 'Peluang Penjualan (Deal)',
    summary:
      'Satu rencana transaksi dengan calon pelanggan yang punya estimasi nilai uang dan target waktu tutup.',
    example: 'Contoh: "Paket Internet Kantor 100 Mbps - PT Maju Bersama" senilai Rp 3.500.000.',
  },
  prospek: {
    title: 'Prospek',
    summary:
      'Calon pelanggan yang baru menunjukkan minat atau baru masuk, tetapi belum masuk diskusi harga.',
    example: 'Misalnya pengunjung yang mengisi formulir tanya paket di website Anda.',
  },
  negosiasi: {
    title: 'Negosiasi',
    summary:
      'Tahap diskusi akhir mengenai harga, jadwal pemasangan, atau syarat kerja sama sebelum tanda tangan.',
    example: 'Calon pelanggan setuju dengan layanan, tinggal menyepakati diskon atau termin bayar.',
  },
  winRate: {
    title: 'Tingkat Keberhasilan (Win Rate)',
    summary:
      'Persentase peluang yang berhasil dimenangkan dibanding total peluang yang sudah selesai (Menang + Kalah).',
    example: 'Jika 4 peluang Menang dan 6 Kalah, maka Win Rate Anda 40%.',
  },
  probabilitas: {
    title: 'Peluang Berhasil (Probabilitas)',
    summary:
      'Perkiraan persentase seberapa besar kemungkinan transaksi berhasil di tahap ini. Semakin maju tahapnya, semakin tinggi persentasenya.',
    example: 'Tahap Prospek biasanya 15%, sedangkan tahap Negosiasi 80%.',
  },
}

export type StageSemanticKind = 'prospect' | 'contact' | 'proposal' | 'negotiation' | 'won' | 'lost'

export interface StageTheme {
  kind: StageSemanticKind
  dotClass: string
  badgeClass: string
  borderClass: string
  barClass: string
  shortMeaning: string
}

const STAGE_THEMES: Record<StageSemanticKind, StageTheme> = {
  prospect: {
    kind: 'prospect',
    dotClass: 'bg-slate-500 dark:bg-slate-400',
    badgeClass:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200',
    borderClass: 'border-t-slate-400 dark:border-t-slate-500',
    barClass: 'bg-slate-500 dark:bg-slate-400',
    shortMeaning: 'Peluang baru masuk, sedang dicek kecocokannya.',
  },
  contact: {
    kind: 'contact',
    dotClass: 'bg-sky-500 dark:bg-sky-400',
    badgeClass:
      'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/60 dark:text-sky-200',
    borderClass: 'border-t-sky-500 dark:border-t-sky-400',
    barClass: 'bg-sky-500 dark:bg-sky-400',
    shortMeaning: 'Calon pelanggan sudah dihubungi untuk gali kebutuhan.',
  },
  proposal: {
    kind: 'proposal',
    dotClass: 'bg-brand-500 dark:bg-brand-400',
    badgeClass:
      'border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-200',
    borderClass: 'border-t-brand-500 dark:border-t-brand-400',
    barClass: 'bg-brand-500 dark:bg-brand-400',
    shortMeaning: 'Penawaran harga atau paket sudah dikirim.',
  },
  negotiation: {
    kind: 'negotiation',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
    borderClass: 'border-t-amber-500 dark:border-t-amber-400',
    barClass: 'bg-amber-500 dark:bg-amber-400',
    shortMeaning: 'Diskusi akhir harga, jadwal, atau syarat sebelum deal.',
  },
  won: {
    kind: 'won',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    badgeClass:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200',
    borderClass: 'border-t-emerald-500 dark:border-t-emerald-400',
    barClass: 'bg-emerald-600 dark:bg-emerald-400',
    shortMeaning: 'Pelanggan setuju membeli dan transaksi berhasil.',
  },
  lost: {
    kind: 'lost',
    dotClass: 'bg-red-600 dark:bg-red-400',
    badgeClass:
      'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200',
    borderClass: 'border-t-red-500 dark:border-t-red-400',
    barClass: 'bg-red-600 dark:bg-red-400',
    shortMeaning: 'Belum berhasil kali ini, catat alasannya untuk evaluasi.',
  },
}

const OPEN_SEQUENCE: StageSemanticKind[] = ['prospect', 'contact', 'proposal', 'negotiation']

export function resolveStageTheme(
  stage: Pick<PipelineStage, 'name' | 'is_won' | 'is_lost'>,
  index = 0,
): StageTheme {
  if (stage.is_won) return STAGE_THEMES.won
  if (stage.is_lost) return STAGE_THEMES.lost

  const lower = stage.name.toLowerCase()
  if (/negosi|nego|closing|review/.test(lower)) return STAGE_THEMES.negotiation
  if (/proposal|penawaran|quote|quotation/.test(lower)) return STAGE_THEMES.proposal
  if (/kontak|contact|qualif|survey|demo|follow/.test(lower)) return STAGE_THEMES.contact
  if (/prospek|new|baru|lead|awal/.test(lower)) return STAGE_THEMES.prospect

  const kind = OPEN_SEQUENCE[Math.min(index, OPEN_SEQUENCE.length - 1)] ?? 'prospect'
  return STAGE_THEMES[kind]
}

export function defaultBeginnerStages(): StageInput[] {
  return [
    { name: 'Prospek', position: 0, probability: '15', is_won: false, is_lost: false },
    { name: 'Kontak', position: 1, probability: '35', is_won: false, is_lost: false },
    { name: 'Proposal', position: 2, probability: '60', is_won: false, is_lost: false },
    { name: 'Negosiasi', position: 3, probability: '80', is_won: false, is_lost: false },
    { name: 'Menang', position: 4, probability: '100', is_won: true, is_lost: false },
    { name: 'Kalah', position: 5, probability: '0', is_won: false, is_lost: true },
  ]
}

export function daysInCurrentStage(
  deal: Pick<Deal, 'updated_at' | 'created_at'>,
  now = new Date(),
): number {
  const ref = deal.updated_at || deal.created_at
  if (!ref) return 0
  const diffMs = now.getTime() - new Date(ref).getTime()
  if (!Number.isFinite(diffMs) || diffMs < 0) return 0
  return Math.floor(diffMs / (24 * 60 * 60 * 1000))
}

export function formatDaysInStage(days: number): string {
  if (days <= 0) return 'Hari ini'
  if (days === 1) return '1 hari'
  return `${days} hari`
}

export function formatDealCurrency(amount: number, currency = 'IDR'): string {
  if (!Number.isFinite(amount)) return 'Rp 0'
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: currency || 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function dealStatusLabel(status: Deal['status']): string {
  if (status === 'won') return 'Menang'
  if (status === 'lost') return 'Kalah'
  return 'Aktif'
}

export function ownerInitials(name: string | undefined): string {
  if (!name?.trim()) return '?'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return (parts[0]?.[0] ?? '?').toUpperCase()
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase()
}

export interface PipelineSummaryMetrics {
  totalDeals: number
  openCount: number
  openPipelineValue: number
  wonThisMonthCount: number
  wonThisMonthValue: number
  winRatePercent: number | null
  avgDaysInStage: number | null
}

function jakartaYearMonth(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date)
  const year = parts.find((p) => p.type === 'year')?.value ?? ''
  const month = parts.find((p) => p.type === 'month')?.value ?? ''
  return `${year}-${month}`
}

export function computePipelineSummary(params: {
  openDeals: Deal[]
  openTotal: number
  wonDeals: Deal[]
  wonTotal: number
  lostTotal: number
  now?: Date
}): PipelineSummaryMetrics {
  const now = params.now ?? new Date()
  const currentYm = jakartaYearMonth(now)

  const openPipelineValue = params.openDeals.reduce(
    (sum, deal) => sum + (Number(deal.value) || 0),
    0,
  )

  const wonThisMonth = params.wonDeals.filter((deal) => {
    const dt = new Date(deal.updated_at || deal.created_at)
    return !Number.isNaN(dt.getTime()) && jakartaYearMonth(dt) === currentYm
  })
  const wonThisMonthValue = wonThisMonth.reduce((sum, deal) => sum + (Number(deal.value) || 0), 0)

  const closedTotal = params.wonTotal + params.lostTotal
  const winRatePercent = closedTotal > 0 ? Math.round((params.wonTotal / closedTotal) * 100) : null

  const avgDaysInStage =
    params.openDeals.length > 0
      ? Math.round(
          params.openDeals.reduce((sum, d) => sum + daysInCurrentStage(d, now), 0) /
            params.openDeals.length,
        )
      : null

  return {
    totalDeals: params.openTotal + params.wonTotal + params.lostTotal,
    openCount: params.openTotal,
    openPipelineValue,
    wonThisMonthCount: wonThisMonth.length,
    wonThisMonthValue,
    winRatePercent,
    avgDaysInStage,
  }
}

export interface ExampleDealPreview {
  title: string
  company: string
  value: number
  stageName: string
  probability: string
  nextStep: string
  owner: string
}

/** Contoh ilustratif (selalu diberi label "Contoh", tidak pernah dicampur ke data/KPI asli). */
export const EXAMPLE_DEALS_FOR_GUIDE: ExampleDealPreview[] = [
  {
    title: 'Internet Kantor 100 Mbps',
    company: 'PT Maju Bersama',
    value: 3500000,
    stageName: 'Proposal',
    probability: '60%',
    nextStep: 'Follow-up penawaran harga besok pukul 10.00',
    owner: 'Contoh Staf',
  },
  {
    title: 'Paket Dedicated Fiber 200 Mbps',
    company: 'CV Sinar Nusantara',
    value: 7200000,
    stageName: 'Negosiasi',
    probability: '80%',
    nextStep: 'Konfirmasi jadwal survei lokasi & kontrak',
    owner: 'Contoh Staf',
  },
]
