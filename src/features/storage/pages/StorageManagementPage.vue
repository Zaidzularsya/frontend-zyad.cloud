<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { UploadCloud } from 'lucide-vue-next'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import { useToast } from '@/components/ui/toast'
import QuotaLimitBanner from '@/features/entitlements/components/QuotaLimitBanner.vue'
import { useEntitlement } from '@/features/entitlements/composables/useEntitlement'
import { errorCode } from '@/features/catalog/utils/errors'
import { isSafeDownloadUrl } from '../utils/downloadUrl'
import { useAuthStore } from '@/stores/auth.store'
import { formatDate } from '@/lib/utils'
import { storageApi, type StorageObject, type StorageObjectClass } from '../api/storage.api'
import {
  useChangeAccessMutation,
  useDeleteFileMutation,
  useInvalidateStorage,
  useRecentFilesQuery,
  useStorageSummaryQuery,
} from '../api/storage.queries'
import FileDetailPanel from '../components/FileDetailPanel.vue'
import FileList from '../components/FileList.vue'
import FileTypeIcon from '../components/FileTypeIcon.vue'
import StorageSummaryPanel from '../components/StorageSummaryPanel.vue'
import UploadDialog from '../components/UploadDialog.vue'
import { describeFile, ORIGIN_LABEL } from '../utils/fileTypes'
import { formatBytes } from '../utils/formatBytes'

const auth = useAuthStore()
const toast = useToast()
const canManage = computed(() => auth.can('storage.object.manage'))

// --- kuota: used dari summary storage, limit dari entitlement dengan fallback summary ---
const summaryQuery = useStorageSummaryQuery()
const summary = computed(() => summaryQuery.data.value)
const storageEntitlement = useEntitlement('storage.max_bytes')
const limitBytes = computed(
  () => storageEntitlement.limit.value ?? summary.value?.limit_bytes ?? undefined,
)
// Ringkasan entitlement bisa stale; label tidak boleh bertentangan dengan angka yang tampil.
const isFull = computed(
  () =>
    storageEntitlement.atLimit.value === true ||
    (!!limitBytes.value && !!summary.value && summary.value.used_bytes >= limitBytes.value),
)

// --- breakpoint lg: di bawahnya detail dibuka lewat modal, bukan pertukaran pane ---
const desktopQuery =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(min-width: 1024px)')
    : null
const isDesktop = ref(desktopQuery ? desktopQuery.matches : true)
const onBreakpoint = (e: MediaQueryListEvent) => {
  isDesktop.value = e.matches
}

// --- daftar dan pilihan ---
const loadedFiles = shallowRef<StorageObject[]>([])
const selectedId = ref<string | null>(null)
// Daftar berhalaman: berkas terpilih bisa tidak ada di halaman termuat (mis. terkena filter).
// Snapshot menjaga panel tetap terbuka; hanya hapus dari halaman ini yang menutupnya.
const snapshot = ref<StorageObject | null>(null)
const shownFile = ref<StorageObject | null>(null) // tetap terisi selama animasi tutup
const openCount = ref(0) // naik tiap detail dibuka agar pratinjau memuat URL baru

const selectedFile = computed<StorageObject | null>(() => {
  if (!selectedId.value) return null
  const loaded = loadedFiles.value.find((f) => f.id === selectedId.value)
  const snap = snapshot.value
  if (!loaded) return snap
  // Snapshot (hasil PATCH) bisa lebih baru dari daftar yang belum selesai di-refetch.
  if (snap && snap.id === loaded.id && Date.parse(snap.updated_at) > Date.parse(loaded.updated_at))
    return snap
  return loaded
})
watch(selectedFile, (f) => {
  if (f) shownFile.value = f
})

function onFilesLoaded(files: StorageObject[]) {
  loadedFiles.value = files
  const match = selectedId.value ? files.find((f) => f.id === selectedId.value) : undefined
  if (match) snapshot.value = match
}

// "Terbaru" = 3 file terbaru workspace, query sendiri (bukan turunan daftar yang bisa terfilter).
const recentQuery = useRecentFilesQuery()
const recentFiles = computed(() => recentQuery.data.value ?? [])

// --- fokus ---
let opener: HTMLElement | null = null

function captureOpener() {
  const el = document.activeElement
  opener = el instanceof HTMLElement && el !== document.body ? el : null
}

function focusDetailClose() {
  // Desktop: tombol X milik panel. Di bawah lg: tombol tutup BaseModal (panel menyembunyikan X-nya).
  const target =
    document.querySelector<HTMLElement>('[data-testid="detail-close"]') ??
    document.querySelector<HTMLElement>(
      '[role="dialog"][aria-label="Detail file"] button[aria-label="Tutup"]',
    )
  target?.focus()
}

function restoreFocus() {
  const target = opener
  opener = null
  if (target && target.isConnected) target.focus()
  else document.querySelector<HTMLElement>('[data-testid="scroll-area"]')?.focus()
}

async function openDetail(file: StorageObject) {
  snapshot.value = file
  shownFile.value = file
  selectedId.value = file.id
  openCount.value++
  await nextTick()
  // Safari tidak memfokuskan tombol saat diklik; baris terpilih ditemukan lewat aria-current.
  if (!opener)
    opener = document.querySelector<HTMLElement>('[data-testid="file-row"][aria-current]')
  focusDetailClose()
}

function onSelect(file: StorageObject) {
  if (selectedId.value === file.id) {
    closeDetail()
    return
  }
  captureOpener()
  void openDetail(file)
}

function onSelectRecent(file: StorageObject, event: Event) {
  if (selectedId.value === file.id) {
    closeDetail()
    return
  }
  opener = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  void openDetail(file)
}

async function closeDetail(options: { restore?: boolean } = {}) {
  selectedId.value = null
  snapshot.value = null
  await nextTick()
  if (options.restore !== false) restoreFocus()
  else opener = null
}

function onModalClose() {
  if (confirmOpen.value || uploadOpen.value) return // Esc milik dialog di atasnya
  void closeDetail()
}

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !selectedId.value || !isDesktop.value) return
  if (confirmOpen.value || uploadOpen.value) return
  void closeDetail()
}

// --- aksi detail ---
const downloading = ref(false)
const changeAccessMutation = useChangeAccessMutation()
const deleteMutation = useDeleteFileMutation()
const busy = computed(
  () => downloading.value || changeAccessMutation.isPending.value || deleteMutation.isPending.value,
)

const ERROR_MESSAGES: Record<string, string> = {
  STORAGE_QUOTA_EXCEEDED: 'Kuota storage penuh. Upgrade plan untuk menambah ruang.',
  ASSET_ACCESS_CHANGE_NOT_ALLOWED: 'Akses hanya bisa diubah untuk file unggahan manual.',
  ASSET_CONCURRENT_CHANGE: 'File baru saja diubah di tempat lain. Daftar sudah diperbarui.',
  STORAGE_CLEANUP_FAILED: 'Akses file tidak diubah karena penyimpanan gagal diperbarui. Coba lagi.',
}

const invalidateStorage = useInvalidateStorage()
const isNotFound = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status === 404

// File sudah dihapus dari tempat lain: tutup panel, segarkan data, beri tahu pengguna.
async function handleStale() {
  confirmOpen.value = false
  invalidateStorage()
  toast.error('File sudah tidak ada.')
  await closeDetail()
}

function apiMessage(error: unknown, fallback: string) {
  const code = errorCode(error)
  if (code && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code]
  const message = (error as { response?: { data?: { message?: string } } } | null)?.response?.data
    ?.message
  return message || fallback
}

async function onDownload() {
  const file = selectedFile.value
  if (!file) return
  downloading.value = true
  try {
    const result = await storageApi.download(file.id, 'attachment')
    if (!isSafeDownloadUrl(result.download_url)) throw new Error('invalid download url')
    window.open(result.download_url, '_blank', 'noopener,noreferrer')
  } catch (error) {
    if (isNotFound(error)) await handleStale()
    else toast.error(apiMessage(error, 'Gagal membuat link unduhan.'))
  } finally {
    downloading.value = false
  }
}

async function onCopyLink() {
  const url = selectedFile.value?.public_url
  if (!url) return
  try {
    await navigator.clipboard.writeText(url)
    toast.success('Link disalin')
  } catch {
    toast.error('Gagal menyalin link. Izinkan akses clipboard atau salin manual dari tab publik.')
  }
}

async function onChangeAccess(cls: StorageObjectClass) {
  const file = selectedFile.value
  if (!file) return
  try {
    const updated = await changeAccessMutation.mutateAsync({ id: file.id, cls })
    // Daftar di-refetch oleh mutation; snapshot menjaga detail benar bila file di luar halaman termuat.
    if (selectedId.value === file.id) snapshot.value = updated
    toast.success(`Akses diubah ke ${cls === 'public' ? 'publik' : 'privat'}`)
  } catch (error) {
    if (isNotFound(error)) await handleStale()
    else {
      // Konflik: data lokal basi; segarkan daftar sebelum pengguna mencoba lagi.
      if (errorCode(error) === 'ASSET_CONCURRENT_CHANGE') void invalidateStorage()
      toast.error(apiMessage(error, 'Gagal mengubah akses file.'))
    }
  }
}

const confirmOpen = ref(false)
const deleteMessage = computed(() => {
  const file = selectedFile.value
  if (!file) return ''
  if (file.origin === 'manual') {
    return `"${file.filename}" akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`
  }
  return `"${file.filename}" akan dihapus permanen dan juga akan hilang dari ${ORIGIN_LABEL[file.origin]} tempat file ini dilampirkan. Tindakan ini tidak dapat dibatalkan.`
})

async function onConfirmDelete() {
  const file = selectedFile.value
  if (!file) return
  try {
    await deleteMutation.mutateAsync(file.id)
    confirmOpen.value = false
    toast.success(`${file.filename} dihapus`)
    await closeDetail()
  } catch (error) {
    if (isNotFound(error)) {
      await handleStale()
      return
    }
    confirmOpen.value = false
    toast.error(apiMessage(error, 'Gagal menghapus file.'))
  }
}

// --- upload dan drop di level halaman ---
const uploadOpen = ref(false)
const droppedFiles = ref<File[]>([])
const dragging = ref(false)
let dragDepth = 0

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')

function openUpload() {
  uploadOpen.value = true
}

function onDragEnter(e: DragEvent) {
  if (!hasFiles(e)) return
  e.preventDefault()
  if (uploadOpen.value || !canManage.value) return
  dragDepth++
  dragging.value = true
}
function onDragOver(e: DragEvent) {
  if (!hasFiles(e)) return
  e.preventDefault() // tanpa ini browser membuka file yang dijatuhkan, juga saat dialog terbuka
}
function onDragLeave() {
  if (dragDepth === 0) return
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) dragging.value = false
}
function onDrop(e: DragEvent) {
  if (!hasFiles(e)) return
  // Drop di dropzone sudah ditangani dialog (defaultPrevented); di luar dropzone cukup dicegah
  // agar browser tidak berpindah ke file. Antrean/dialog kedua tidak dibuat saat dialog terbuka.
  if (uploadOpen.value || e.defaultPrevented) {
    e.preventDefault()
    return
  }
  e.preventDefault()
  dragDepth = 0
  dragging.value = false
  if (!canManage.value) return
  const files = Array.from(e.dataTransfer?.files ?? [])
  if (files.length === 0) return
  droppedFiles.value = files // array baru tiap drop supaya dialog memprosesnya
  uploadOpen.value = true
}

onMounted(() => {
  desktopQuery?.addEventListener?.('change', onBreakpoint)
  document.addEventListener('keydown', onKeydown)
  window.addEventListener('dragenter', onDragEnter)
  window.addEventListener('dragover', onDragOver)
  window.addEventListener('dragleave', onDragLeave)
  window.addEventListener('drop', onDrop)
})
onBeforeUnmount(() => {
  desktopQuery?.removeEventListener?.('change', onBreakpoint)
  document.removeEventListener('keydown', onKeydown)
  window.removeEventListener('dragenter', onDragEnter)
  window.removeEventListener('dragover', onDragOver)
  window.removeEventListener('dragleave', onDragLeave)
  window.removeEventListener('drop', onDrop)
})

const detailOpenDesktop = computed(() => isDesktop.value && !!selectedFile.value)
const detailModalOpen = computed(() => !isDesktop.value && !!selectedFile.value)
</script>

<template>
  <div class="space-y-6" data-testid="page-root">
    <PageHeader
      title="Files"
      description="Kelola file workspace ini: dokumen, gambar, dan lampiran dari modul lain."
    >
      <button
        v-if="canManage"
        type="button"
        class="inline-flex items-center gap-2 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
        @click="openUpload"
      >
        <UploadCloud class="size-4" aria-hidden="true" />
        Upload file
      </button>
    </PageHeader>

    <QuotaLimitBanner
      feature-key="storage.max_bytes"
      noun="storage"
      :format="formatBytes"
      :full="isFull"
      :used-override="summary?.used_bytes"
      :limit-override="limitBytes"
    />

    <section v-if="recentFiles.length > 0" data-testid="recent-row" aria-labelledby="recent-title">
      <h2 id="recent-title" class="mb-2 text-sm font-semibold text-gray-900 dark:text-gray-100">
        Terbaru
      </h2>
      <ul class="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
        <li v-for="f in recentFiles" :key="f.id" class="min-w-0">
          <button
            type="button"
            data-testid="recent-item"
            class="flex w-full min-w-0 items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 text-left hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-gray-800 dark:bg-gray-900 dark:hover:bg-gray-800/60"
            @click="onSelectRecent(f, $event)"
          >
            <FileTypeIcon :icon-key="describeFile(f.filename, f.mime_type).iconKey" :size="32" />
            <span class="min-w-0">
              <span class="block truncate text-sm font-medium text-gray-900 dark:text-gray-100">
                {{ f.filename }}
              </span>
              <span class="block truncate text-xs text-gray-600 dark:text-gray-400">
                {{ formatBytes(f.size_bytes) }} · {{ formatDate(f.created_at) }}
              </span>
            </span>
          </button>
        </li>
      </ul>
    </section>

    <div
      class="grid gap-6 lg:h-[clamp(520px,calc(100dvh_-_22rem),760px)] lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[minmax(0,1fr)]"
    >
      <div class="h-[60dvh] min-h-0 lg:h-full">
        <FileList
          :selected-id="selectedId"
          :can-upload="canManage"
          @select="onSelect"
          @upload="openUpload"
          @files-loaded="onFilesLoaded"
        />
      </div>

      <div
        class="relative min-h-0 rounded-2xl border border-gray-200 bg-white lg:h-full dark:border-gray-800 dark:bg-gray-900"
      >
        <div
          data-testid="pane-summary"
          class="pane p-5 lg:absolute lg:inset-0"
          :class="detailOpenDesktop ? 'pane-hidden pane-out-left' : ''"
          :inert="detailOpenDesktop || undefined"
          :aria-hidden="detailOpenDesktop"
        >
          <StorageSummaryPanel
            :summary="summary"
            :limit-bytes="limitBytes"
            :is-full="isFull"
            :loading="summaryQuery.isPending.value"
            :can-upgrade="true"
          />
        </div>

        <div
          v-if="isDesktop"
          data-testid="pane-detail"
          class="pane absolute inset-0"
          :class="detailOpenDesktop ? '' : 'pane-hidden pane-out-right'"
          :inert="!detailOpenDesktop || undefined"
          :aria-hidden="!detailOpenDesktop"
        >
          <FileDetailPanel
            v-if="shownFile"
            :file="shownFile"
            :can-manage="canManage"
            :busy="busy"
            :open-key="openCount"
            @close="closeDetail()"
            @download="onDownload"
            @delete="confirmOpen = true"
            @change-access="onChangeAccess"
            @copy-link="onCopyLink"
          />
        </div>
      </div>
    </div>

    <BaseModal :open="detailModalOpen" title="Detail file" @close="onModalClose">
      <FileDetailPanel
        v-if="selectedFile"
        :file="selectedFile"
        :can-manage="canManage"
        :busy="busy"
        hide-close
        @close="closeDetail()"
        @download="onDownload"
        @delete="confirmOpen = true"
        @change-access="onChangeAccess"
        @copy-link="onCopyLink"
      />
    </BaseModal>

    <ConfirmDialog
      :open="confirmOpen"
      title="Hapus file"
      :message="deleteMessage"
      confirm-label="Hapus file"
      tone="danger"
      :loading="deleteMutation.isPending.value"
      @confirm="onConfirmDelete"
      @cancel="confirmOpen = false"
    />

    <!-- Selalu terpasang: menutup/membuka ulang dialog tidak membuat antrean kedua. -->
    <UploadDialog :open="uploadOpen" :initial-files="droppedFiles" @close="uploadOpen = false" />

    <div
      v-if="dragging"
      class="pointer-events-none fixed inset-4 z-40 flex items-center justify-center rounded-2xl border-2 border-dashed border-sky-600 bg-sky-50/90 text-base font-semibold text-sky-900 dark:border-sky-400 dark:bg-sky-950/90 dark:text-sky-100"
      aria-hidden="true"
    >
      Lepas file di sini untuk mengunggah
    </div>
  </div>
</template>

<style scoped>
.pane {
  transition:
    transform 260ms ease,
    opacity 260ms ease,
    visibility 0s;
}
/* Visibility flips immediately on open (so focus() works on the next tick) and only after the
   fade-out finishes on close. */
.pane-hidden {
  opacity: 0;
  visibility: hidden;
  transition:
    transform 260ms ease,
    opacity 260ms ease,
    visibility 0s linear 260ms;
}
.pane-out-left {
  transform: translateX(-16px);
}
.pane-out-right {
  transform: translateX(16px);
}
@media (prefers-reduced-motion: reduce) {
  .pane {
    transition: none;
  }
}
</style>
