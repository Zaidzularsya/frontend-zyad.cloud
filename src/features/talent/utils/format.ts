import { BACKGROUND_OPTIONS, RATE_UNIT_OPTIONS, ROLE_INTEREST_OPTIONS } from '../constants'
import type {
  BatchSchedulePhaseKind,
  TalentBackground,
  TalentRateUnit,
  TalentRoleInterest,
} from '../types'

const idrFormatter = new Intl.NumberFormat('id-ID')

export function formatRupiah(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'Rp0'
  return `Rp${idrFormatter.format(Math.round(amount))}`
}

export function formatExpectedRate(amount: number, unit: TalentRateUnit | string): string {
  const unitMeta = RATE_UNIT_OPTIONS.find((item) => item.value === unit)
  const suffix = unitMeta ? unitMeta.shortLabel : unit
  return `${formatRupiah(amount)} / ${suffix}`
}

export function backgroundLabel(value: TalentBackground | string): string {
  return BACKGROUND_OPTIONS.find((item) => item.value === value)?.label ?? value
}

export function roleInterestLabel(value: TalentRoleInterest | string): string {
  return ROLE_INTEREST_OPTIONS.find((item) => item.value === value)?.label ?? value
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '-'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '-'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function whatsappUrl(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '')
  if (!digits) return ''
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits
  return `https://wa.me/${normalized}`
}

const wibDateInputFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Formats an ISO timestamp into YYYY-MM-DD in Asia/Jakarta (WIB) to avoid UTC off-by-one shifts. */
export function isoToWibDateInput(iso?: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return wibDateInputFormatter.format(date)
}

/** Converts a YYYY-MM-DD date string to start-of-day WIB ISO timestamp. */
export function wibDateToStartISO(dateStr: string): string {
  return `${dateStr.trim()}T00:00:00+07:00`
}

/** Converts a YYYY-MM-DD date string to end-of-day WIB ISO timestamp. */
export function wibDateToEndISO(dateStr: string): string {
  return `${dateStr.trim()}T23:59:59+07:00`
}

export function formatDateShortWib(iso: string | null | undefined): string {
  if (!iso) return '-'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export interface SchedulePhaseMeta {
  kind: BatchSchedulePhaseKind
  label: string
  shortLabel: string
  badgeClass: string
  barClass: string
  dotClass: string
  defaultTitle: string
}

export const SCHEDULE_PHASE_OPTIONS: SchedulePhaseMeta[] = [
  {
    kind: 'registration',
    label: 'Periode Pendaftaran',
    shortLabel: 'Pendaftaran',
    badgeClass:
      'bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800',
    barClass: 'bg-[#0284C7] hover:bg-[#0369A1] dark:bg-sky-600 dark:hover:bg-sky-500 text-white',
    dotClass: 'bg-[#0284C7]',
    defaultTitle: 'Periode Pendaftaran Peserta',
  },
  {
    kind: 'learning',
    label: 'Bootcamp Pembelajaran',
    shortLabel: 'Pembelajaran',
    badgeClass:
      'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800',
    barClass: 'bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-blue-600 dark:hover:bg-blue-500 text-white',
    dotClass: 'bg-[#2563EB]',
    defaultTitle: 'Bootcamp Pembelajaran: Materi & Modul',
  },
  {
    kind: 'task',
    label: 'Periode Tugas',
    shortLabel: 'Tugas',
    badgeClass:
      'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800',
    barClass: 'bg-[#0F766E] hover:bg-[#115E59] dark:bg-teal-600 dark:hover:bg-teal-500 text-white',
    dotClass: 'bg-[#0F766E]',
    defaultTitle: 'Periode Pengerjaan Tugas & Praktik',
  },
  {
    kind: 'assessment',
    label: 'Periode Asesmen',
    shortLabel: 'Asesmen',
    badgeClass:
      'bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800',
    barClass:
      'bg-[#D97706] hover:bg-[#B45309] dark:bg-amber-600 dark:hover:bg-amber-500 text-white',
    dotClass: 'bg-[#D97706]',
    defaultTitle: 'Periode Asesmen & Evaluasi',
  },
  {
    kind: 'announcement',
    label: 'Pengumuman',
    shortLabel: 'Pengumuman',
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
    barClass:
      'bg-[#059669] hover:bg-[#047857] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white',
    dotClass: 'bg-[#059669]',
    defaultTitle: 'Pengumuman Hasil Batch',
  },
  {
    kind: 'custom',
    label: 'Lainnya / Kustom',
    shortLabel: 'Kustom',
    badgeClass:
      'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/60 dark:text-violet-200 dark:border-violet-800',
    barClass:
      'bg-[#7C3AED] hover:bg-[#6D28D9] dark:bg-violet-600 dark:hover:bg-violet-500 text-white',
    dotClass: 'bg-[#7C3AED]',
    defaultTitle: '',
  },
]

const DEFAULT_PHASE_META: SchedulePhaseMeta = SCHEDULE_PHASE_OPTIONS[0]!

export function schedulePhaseMeta(kind: BatchSchedulePhaseKind | string): SchedulePhaseMeta {
  return SCHEDULE_PHASE_OPTIONS.find((item) => item.kind === kind) ?? DEFAULT_PHASE_META
}

export function scheduleDisplayLabel(
  item: { phase_kind: BatchSchedulePhaseKind | string; custom_label?: string },
  short = false,
): string {
  if (item.phase_kind === 'custom' && item.custom_label?.trim()) {
    return item.custom_label.trim()
  }
  const meta = schedulePhaseMeta(item.phase_kind)
  return short ? meta.shortLabel : meta.label
}
