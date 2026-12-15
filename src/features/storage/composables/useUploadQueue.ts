import { computed, ref } from 'vue'

import { validateUpload } from '../utils/fileTypes'
import { isStorageQuotaError } from '../utils/storageQuota'

export type UploadStatus = 'queued' | 'uploading' | 'done' | 'failed'

export interface UploadItem {
  id: number
  file: File
  status: UploadStatus
  error?: string
}

const FALLBACK_ERROR = 'Gagal mengunggah file.'

function apiMessage(error: unknown): string {
  const message = (error as { response?: { data?: { message?: unknown } } } | null)?.response?.data
    ?.message
  return typeof message === 'string' && message ? message : FALLBACK_ERROR
}

// Antrean berurutan: satu upload pada satu waktu. Tidak terikat lifecycle komponen,
// jadi rantai promise tetap jalan (dan onFinished tetap terpanggil) walau dialog ditutup.
export function useUploadQueue(opts: {
  upload: (file: File) => Promise<unknown>
  onFinished: () => void
}) {
  const items = ref<UploadItem[]>([])
  const quotaBlocked = ref(false)
  let quotaItem: UploadItem | null = null // file yang memicu 409 kuota; diulang saat retry()
  let nextId = 1
  let draining = false
  let dirty = false // ada done/failed baru sejak onFinished terakhir

  const running = computed(() => items.value.some((i) => i.status === 'uploading'))
  const waitingCount = computed(() => items.value.filter((i) => i.status === 'queued').length)

  async function drain() {
    if (draining) return
    draining = true
    try {
      while (!quotaBlocked.value) {
        const next = items.value.find((i) => i.status === 'queued')
        if (!next) break
        next.status = 'uploading'
        try {
          await opts.upload(next.file)
          next.status = 'done'
        } catch (error) {
          next.status = 'failed'
          if (isStorageQuotaError(error)) {
            next.error = 'Kuota storage penuh.'
            quotaBlocked.value = true
            quotaItem = next
          } else {
            next.error = apiMessage(error)
          }
        }
        dirty = true
      }
    } finally {
      draining = false
    }
    if (dirty) {
      dirty = false
      opts.onFinished()
    }
  }

  function add(files: File[]) {
    let hasValid = false
    for (const file of files) {
      const error = validateUpload(file)
      const item: UploadItem = {
        id: nextId++,
        file,
        status: error ? 'failed' : 'queued',
        ...(error ? { error } : {}),
      }
      items.value.push(item)
      if (error) dirty = true
      else hasValid = true
    }
    // File baru yang valid memberi kesempatan mencoba lagi setelah kuota diperbarui.
    if (hasValid) quotaBlocked.value = false
    void drain()
  }

  // Coba lagi setelah kuota diperbarui: lepas blokir, antre ulang file pemicu 409, lanjutkan antrean.
  function retry() {
    quotaBlocked.value = false
    if (quotaItem && items.value.includes(quotaItem)) {
      quotaItem.status = 'queued'
      delete quotaItem.error
    }
    quotaItem = null
    void drain()
  }

  function clearFinished() {
    items.value = items.value.filter((i) => i.status === 'queued' || i.status === 'uploading')
  }

  return { items, add, running, quotaBlocked, waitingCount, clearFinished, retry }
}
