export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

export type UsageToneName = 'brand' | 'warning' | 'danger' | 'unlimited'

const TONES: Record<Tone, { badge: string; dot: string; text: string }> = {
  neutral: {
    badge: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
    dot: 'bg-gray-400',
    text: 'text-gray-600 dark:text-gray-400',
  },
  info: {
    badge: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
    dot: 'bg-brand-500',
    text: 'text-brand-600 dark:text-brand-400',
  },
  success: {
    badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    dot: 'bg-emerald-500',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
  warning: {
    badge: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    dot: 'bg-amber-500',
    text: 'text-amber-600 dark:text-amber-400',
  },
  danger: {
    badge: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
    dot: 'bg-red-500',
    text: 'text-red-600 dark:text-red-400',
  },
}

export function toneClasses(tone: Tone): { badge: string; dot: string; text: string } {
  return TONES[tone]
}

export function usageTone(
  percent: number | undefined,
  atLimit: boolean,
  unlimited = false,
): UsageToneName {
  if (atLimit) return 'danger'
  if (unlimited) return 'unlimited'
  if (percent === undefined) return 'brand'
  if (percent >= 100) return 'danger'
  if (percent >= 80) return 'warning'
  return 'brand'
}
