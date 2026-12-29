import { computed, ref, watch, type MaybeRefOrGetter } from 'vue'

import { useMyTalentPortalQuery } from '../api/talent.queries'
import type { MyTalentApplication, PublicTalentBatch, TalentBatchAccessMode } from '../types'

const SELECTED_BATCH_STORAGE_KEY = 'zyad_talent_selected_batch_id_v1'

export interface TalentBatchEntry {
  batch: PublicTalentBatch
  application: MyTalentApplication | null
  mode: TalentBatchAccessMode
  badgeLabel: string
  badgeTone: 'teal' | 'sky' | 'amber' | 'rose' | 'slate'
  canEnroll: boolean
  isHistory: boolean
  isProgramLocked: boolean
  isProgramReadOnly: boolean
  shortLabel: string
}

const selectedBatchId = ref<string>('')
const reenrollTargetBatchId = ref<string | null>(null)

function readStoredBatchId(): string {
  try {
    return window.sessionStorage.getItem(SELECTED_BATCH_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

function writeStoredBatchId(id: string) {
  try {
    if (id) window.sessionStorage.setItem(SELECTED_BATCH_STORAGE_KEY, id)
    else window.sessionStorage.removeItem(SELECTED_BATCH_STORAGE_KEY)
  } catch {
    // Ignore storage quota or SSR errors.
  }
}

if (typeof window !== 'undefined') {
  selectedBatchId.value = readStoredBatchId()
}

export function extractShortBatchLabel(title: string, slug?: string): string {
  const match = title.match(/batch\s*\d+/i) || slug?.match(/batch[-_\s]*(\d+)/i)
  if (match) {
    const num = match[0].match(/\d+/)?.[0]
    if (num) return `Batch ${num}`
  }
  return title.length > 26 ? `${title.slice(0, 26).trim()}...` : title
}

export function resolveBatchEntry(
  batch: PublicTalentBatch,
  application: MyTalentApplication | null,
): TalentBatchEntry {
  const shortLabel = extractShortBatchLabel(batch.title, batch.slug)
  const isClosed = batch.status === 'closed' || batch.status === 'archived'

  if (application) {
    if (application.status === 'rejected') {
      return {
        batch,
        application,
        mode: 'history_failed',
        badgeLabel: isClosed ? 'Ditutup / Tidak Lolos' : 'Belum Lolos',
        badgeTone: 'rose',
        canEnroll: false,
        isHistory: true,
        isProgramLocked: false,
        isProgramReadOnly: true,
        shortLabel,
      }
    }
    if (isClosed) {
      return {
        batch,
        application,
        mode: 'history_closed',
        badgeLabel: application.status === 'accepted' ? 'Selesai / Lulus' : 'Ditutup',
        badgeTone: 'slate',
        canEnroll: false,
        isHistory: true,
        isProgramLocked: false,
        isProgramReadOnly: true,
        shortLabel,
      }
    }
    if (application.status === 'accepted') {
      return {
        batch,
        application,
        mode: 'active',
        badgeLabel: 'Aktif',
        badgeTone: 'teal',
        canEnroll: false,
        isHistory: false,
        isProgramLocked: false,
        isProgramReadOnly: false,
        shortLabel,
      }
    }
    return {
      batch,
      application,
      mode: 'pending',
      badgeLabel:
        application.status === 'invited'
          ? 'Diundang Seleksi'
          : application.status === 'waitlisted'
            ? 'Cadangan'
            : 'Menunggu Verifikasi',
      badgeTone: 'sky',
      canEnroll: false,
      isHistory: false,
      isProgramLocked: false,
      isProgramReadOnly: false,
      shortLabel,
    }
  }

  if (batch.status === 'open') {
    if (batch.is_registration_open === false) {
      return {
        batch,
        application: null,
        mode: 'history_closed',
        badgeLabel:
          batch.registration_state === 'upcoming' ? 'Segera Dibuka' : 'Pendaftaran Ditutup',
        badgeTone: batch.registration_state === 'upcoming' ? 'sky' : 'slate',
        canEnroll: false,
        isHistory: false,
        isProgramLocked: true,
        isProgramReadOnly: true,
        shortLabel,
      }
    }
    return {
      batch,
      application: null,
      mode: 'locked_unenrolled',
      badgeLabel: 'Pendaftaran Dibuka',
      badgeTone: 'amber',
      canEnroll: true,
      isHistory: false,
      isProgramLocked: true,
      isProgramReadOnly: false,
      shortLabel,
    }
  }

  return {
    batch,
    application: null,
    mode: 'history_closed',
    badgeLabel: 'Ditutup',
    badgeTone: 'slate',
    canEnroll: false,
    isHistory: true,
    isProgramLocked: true,
    isProgramReadOnly: true,
    shortLabel,
  }
}

export function useTalentBatchContext(enabled: MaybeRefOrGetter<boolean> = true) {
  const portalQuery = useMyTalentPortalQuery(enabled)

  const applications = computed<MyTalentApplication[]>(() => {
    const data = portalQuery.data.value
    if (!data) return []
    if (Array.isArray(data.applications) && data.applications.length > 0) {
      return data.applications
    }
    return data.application ? [data.application] : []
  })

  const batches = computed<PublicTalentBatch[]>(() => {
    const data = portalQuery.data.value
    if (!data) return []
    if (Array.isArray(data.batches) && data.batches.length > 0) {
      return data.batches
    }
    const list: PublicTalentBatch[] = []
    if (data.active_batch) list.push(data.active_batch)
    for (const app of applications.value) {
      if (!list.some((b) => b.id === app.batch_id)) {
        list.push({
          id: app.batch_id,
          slug: app.batch_slug,
          title: app.batch_title,
          description: '',
          status: app.status === 'rejected' ? 'closed' : 'open',
          capacity: 20,
        })
      }
    }
    return list
  })

  const entries = computed<TalentBatchEntry[]>(() => {
    const appByBatch = new Map<string, MyTalentApplication>()
    for (const app of applications.value) {
      appByBatch.set(app.batch_id, app)
    }
    return batches.value.map((batch) => resolveBatchEntry(batch, appByBatch.get(batch.id) ?? null))
  })

  const openOrActiveEntries = computed(() => entries.value.filter((e) => !e.isHistory))
  const historyEntries = computed(() => entries.value.filter((e) => e.isHistory))

  // Latest application across all periods acts as Global Master Profile source.
  const masterProfile = computed<MyTalentApplication | null>(() => applications.value[0] ?? null)

  // Open batch where this talent is not yet enrolled (triggers Enroll / Re-enrollment CTA).
  const eligibleOpenBatch = computed<TalentBatchEntry | null>(
    () => entries.value.find((e) => e.canEnroll) ?? null,
  )

  // Previous failed/closed enrollment (for Scenario B feedback review during re-enrollment).
  const latestHistoryEntry = computed<TalentBatchEntry | null>(
    () => historyEntries.value[0] ?? null,
  )

  // Auto-select sensible default batch when data loads or stored selection disappears.
  watch(
    entries,
    (list) => {
      if (list.length === 0) return
      if (selectedBatchId.value && list.some((e) => e.batch.id === selectedBatchId.value)) return
      const preferred =
        list.find((e) => e.mode === 'active') ||
        list.find((e) => e.mode === 'pending') ||
        list.find((e) => e.canEnroll) ||
        list[0]
      if (preferred) {
        selectedBatchId.value = preferred.batch.id
        writeStoredBatchId(preferred.batch.id)
      }
    },
    { immediate: true },
  )

  const selectedEntry = computed<TalentBatchEntry | null>(() => {
    if (entries.value.length === 0) return null
    return (
      entries.value.find((e) => e.batch.id === selectedBatchId.value) ?? entries.value[0] ?? null
    )
  })

  const reenrollTargetEntry = computed<TalentBatchEntry | null>(() => {
    if (!reenrollTargetBatchId.value) return null
    return entries.value.find((e) => e.batch.id === reenrollTargetBatchId.value) ?? null
  })

  const isProgramLocked = computed(() => Boolean(selectedEntry.value?.isProgramLocked))
  const isHistoryReadOnly = computed(() => Boolean(selectedEntry.value?.isProgramReadOnly))

  // Progress indicator for sidebar mini widget (active/pending batch).
  const activeBatchProgressPercent = computed(() => {
    const entry = selectedEntry.value
    if (!entry?.application) return 0
    if (entry.application.status === 'accepted') return 65
    if (entry.application.status === 'invited') return 45
    if (entry.application.status === 'registered') return 25
    if (entry.application.status === 'waitlisted') return 35
    return 100
  })

  function selectBatch(batchId: string) {
    selectedBatchId.value = batchId
    writeStoredBatchId(batchId)
  }

  function openReenroll(batchId?: string) {
    const target = batchId || eligibleOpenBatch.value?.batch.id || null
    if (!target) return
    reenrollTargetBatchId.value = target
  }

  function closeReenroll() {
    reenrollTargetBatchId.value = null
  }

  return {
    portalQuery,
    batches,
    applications,
    entries,
    openOrActiveEntries,
    historyEntries,
    selectedBatchId,
    selectedEntry,
    masterProfile,
    eligibleOpenBatch,
    latestHistoryEntry,
    isProgramLocked,
    isHistoryReadOnly,
    activeBatchProgressPercent,
    reenrollTargetBatchId,
    reenrollTargetEntry,
    selectBatch,
    openReenroll,
    closeReenroll,
  }
}
