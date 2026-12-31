import type { BatchRoleScope, BatchTask, BatchTaskKind } from '../types'
import { formatDateShortWib } from './format'

export type TaskSubmissionDisplayStatus =
  | 'not_submitted'
  | 'draft'
  | 'submitted'
  | 'revision_requested'
  | 'graded'

export interface DeliverableChip {
  text: string
  kind: 'repo' | 'video' | 'doc' | 'link'
}

export function splitDeliverableItems(raw: string): DeliverableChip[] {
  const cleaned = raw.trim()
  if (!cleaned) return []
  const parts = cleaned
    .split(/\s*\+\s*|\n|;\s*/)
    .map((item) =>
      item
        .replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '')
        .replace(/\.$/, '')
        .trim(),
    )
    .filter((item) => item.length > 0)

  const list = parts.length > 0 ? parts : [cleaned]
  return list.map((text) => {
    const lower = text.toLowerCase()
    if (
      lower.includes('video') ||
      lower.includes('loom') ||
      lower.includes('youtube') ||
      lower.includes('demo')
    ) {
      return { text, kind: 'video' }
    }
    if (
      lower.includes('repo') ||
      lower.includes('git') ||
      lower.includes('pull request') ||
      lower.includes('pr ')
    ) {
      return { text, kind: 'repo' }
    }
    if (lower.includes('tautan') || lower.includes('url') || lower.includes('link')) {
      return { text, kind: 'link' }
    }
    return { text, kind: 'doc' }
  })
}

export const MAX_QA_ITEMS = 12

export function splitQaCriteriaItems(raw: string): string[] {
  const cleaned = raw.trim()
  if (!cleaned) return []
  const byLines = cleaned
    .split(/\n|;\s*/)
    .map((s) =>
      s
        .replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '')
        .replace(/\.$/, '')
        .trim(),
    )
    .filter(Boolean)

  if (byLines.length > 1) {
    return byLines.slice(0, MAX_QA_ITEMS)
  }

  const single = byLines[0]
  if (!single) return []

  const out: string[] = []
  const sentences = single
    .split(/\.\s+(?=[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean)
  for (const sentence of sentences) {
    const clauses = sentence
      .split(/,\s+(?:serta\s+|dan\s+)?|\s+serta\s+/)
      .map((c) =>
        c
          .replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '')
          .replace(/\.$/, '')
          .trim(),
      )
      .filter(Boolean)
    if (clauses.length > 1 && clauses.every((c) => c.length >= 16)) {
      out.push(...clauses)
    } else {
      out.push(sentence.replace(/\.$/, ''))
    }
  }
  return out.length > 0 ? out.slice(0, MAX_QA_ITEMS) : [cleaned]
}

export function kindMeta(kind: BatchTaskKind) {
  if (kind === 'questionnaire') {
    return {
      label: 'Kuesioner',
      badgeClass:
        'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100',
    }
  }
  if (kind === 'project_requirement') {
    return {
      label: 'Requirement Proyek',
      badgeClass:
        'border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200',
    }
  }
  return {
    label: 'Tugas Praktik',
    badgeClass:
      'border-sky-200 bg-sky-50 text-[#0369A1] dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200',
  }
}

export function roleLabel(scope: BatchRoleScope): string {
  if (scope === 'solution_engineer') return 'Solution Engineer (SA & Builder)'
  if (scope === 'qa') return 'QA (Quality Assurance)'
  return 'Semua Peran'
}

export function statusMeta(status: TaskSubmissionDisplayStatus) {
  if (status === 'graded') {
    return {
      label: 'Dinilai',
      badgeClass:
        'border-sky-200 bg-sky-50 text-[#0369A1] dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-200',
      dotClass: 'bg-[#0284C7]',
    }
  }
  if (status === 'submitted') {
    return {
      label: 'Terkumpul',
      badgeClass:
        'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
      dotClass: 'bg-emerald-500',
    }
  }
  if (status === 'revision_requested') {
    return {
      label: 'Perlu Revisi',
      badgeClass:
        'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200',
      dotClass: 'bg-rose-500',
    }
  }
  if (status === 'draft') {
    return {
      label: 'Draf',
      badgeClass:
        'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
      dotClass: 'bg-amber-500',
    }
  }
  return {
    label: 'Belum Dikumpulkan',
    badgeClass:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    dotClass: 'bg-slate-400',
  }
}

export function deadlineMeta(
  dueAt: string | null | undefined,
  status: TaskSubmissionDisplayStatus,
) {
  if (!dueAt) return null
  const dueMs = new Date(dueAt).getTime()
  if (!Number.isFinite(dueMs)) return null
  const diffDays = Math.ceil((dueMs - Date.now()) / 86_400_000)
  const formatted = formatDateShortWib(dueAt)

  if (status === 'submitted' || status === 'graded') {
    return {
      text: `Tenggat ${formatted}`,
      hint: '',
      chipClass:
        'border-gray-200 bg-gray-50 text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300',
    }
  }
  if (diffDays < 0) {
    return {
      text: `Tenggat ${formatted}`,
      hint: 'Terlewat',
      chipClass:
        'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200',
    }
  }
  if (diffDays <= 7) {
    return {
      text: `Tenggat ${formatted}`,
      hint: diffDays === 0 ? 'Hari ini' : `${diffDays} hari lagi`,
      chipClass:
        'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
    }
  }
  return {
    text: `Tenggat ${formatted}`,
    hint: `${diffDays} hari lagi`,
    chipClass:
      'border-gray-200 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300',
  }
}

export function primaryCtaLabel(task: BatchTask, status: TaskSubmissionDisplayStatus): string {
  if (status === 'graded') return 'Lihat Penilaian'
  if (status === 'submitted') return 'Edit Pengumpulan'
  if (status === 'revision_requested') return 'Perbaiki & Kirim Ulang'
  if (status === 'draft') return 'Lanjutkan Draf'
  return task.kind === 'questionnaire' ? 'Isi Kuesioner' : 'Kumpulkan Tugas'
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed) return false
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}
