<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { CheckCircle2, Clock, Loader2, UploadCloud, XCircle } from 'lucide-vue-next'

import BaseModal from '@/components/ui/BaseModal.vue'
import { upgradeTarget } from '@/features/entitlements/utils/upgrade'
import { storageApi } from '../api/storage.api'
import { useInvalidateStorage } from '../api/storage.queries'
import { useUploadQueue, type UploadStatus } from '../composables/useUploadQueue'
import { describeFile, UPLOAD_ACCEPT } from '../utils/fileTypes'
import { formatBytes } from '../utils/formatBytes'
import FileTypeIcon from './FileTypeIcon.vue'

const props = defineProps<{ open: boolean; initialFiles?: File[] }>()
const emit = defineEmits<{ close: [] }>()

// Antrean dimiliki dialog. Closure-nya tidak bergantung pada lifecycle komponen, jadi
// menutup/unmount dialog tidak menghentikan upload dan onFinished tetap terpanggil.
const invalidateStorage = useInvalidateStorage()
const { items, add, quotaBlocked, waitingCount, running, clearFinished, retry } = useUploadQueue({
  upload: (file) => storageApi.upload(file),
  onFinished: invalidateStorage,
})

const isDragging = ref(false)
const inputRef = ref<HTMLInputElement | null>(null)
const pickButton = ref<HTMLButtonElement | null>(null)

// Fokus masuk ke "Pilih file" saat dibuka dan kembali ke pemicu semula saat ditutup.
let previouslyFocused: HTMLElement | null = null
watch(
  () => props.open,
  async (open, wasOpen) => {
    if (open) {
      const active = document.activeElement
      previouslyFocused = active instanceof HTMLElement && active !== document.body ? active : null
      await nextTick()
      pickButton.value?.focus()
    } else if (wasOpen) {
      const target = previouslyFocused
      previouslyFocused = null
      await nextTick()
      if (target && target.isConnected) target.focus()
    }
  },
  { immediate: true },
)

// initialFiles hanya diproses saat dialog terbuka, dan tiap array hanya sekali.
let lastAdded: File[] | undefined
watch(
  [() => props.open, () => props.initialFiles] as const,
  ([open, files]) => {
    if (open && files && files.length > 0 && files !== lastAdded) {
      lastAdded = files
      add(files)
    }
  },
  { immediate: true },
)

function onDrop(event: DragEvent) {
  isDragging.value = false
  const files = Array.from(event.dataTransfer?.files ?? [])
  if (files.length > 0) add(files)
}

function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  if (files.length > 0) add(files)
  input.value = '' // supaya file yang sama bisa dipilih lagi
}

const STATUS_LABEL: Record<UploadStatus, string> = {
  queued: 'Menunggu',
  uploading: 'Mengunggah',
  done: 'Berhasil',
  failed: 'Gagal',
}
</script>

<template>
  <BaseModal :open="open" title="Upload file" width-class="max-w-xl" @close="emit('close')">
    <div
      data-test="dropzone"
      class="rounded-xl border-2 border-dashed p-6 text-center transition-colors motion-reduce:transition-none"
      :class="
        isDragging
          ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/30'
          : 'border-gray-300 dark:border-gray-700'
      "
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="onDrop"
    >
      <UploadCloud
        class="mx-auto mb-3 size-8 text-gray-500 dark:text-gray-400"
        aria-hidden="true"
      />
      <p class="text-sm text-gray-700 dark:text-gray-300">
        Tarik file ke sini, atau
        <button
          ref="pickButton"
          type="button"
          class="rounded font-semibold text-sky-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:text-sky-300"
          @click="inputRef?.click()"
        >
          Pilih file
        </button>
      </p>
      <p class="mt-1 text-xs text-gray-600 dark:text-gray-400">
        PDF, Word, Excel, PowerPoint, CSV, teks, gambar, MP4, MP3, atau ZIP. Maksimal 10 MB per
        file.
      </p>
      <input
        ref="inputRef"
        type="file"
        multiple
        class="sr-only"
        tabindex="-1"
        :accept="UPLOAD_ACCEPT"
        @change="onFileChange"
      />
    </div>

    <div
      v-if="quotaBlocked"
      role="alert"
      class="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
    >
      Kuota storage penuh.
      <template v-if="waitingCount > 0">{{ waitingCount }} file belum diunggah.</template>
      <RouterLink
        :to="upgradeTarget()"
        class="ml-1 rounded font-semibold underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
      >
        Upgrade plan
      </RouterLink>
      <button
        type="button"
        class="ml-3 rounded font-semibold underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
        @click="retry"
      >
        Coba lagi
      </button>
    </div>

    <ul v-if="items.length > 0" class="mt-4 max-h-72 space-y-2 overflow-y-auto" aria-live="polite">
      <li
        v-for="item in items"
        :key="item.id"
        data-test="upload-row"
        class="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2 dark:border-gray-800"
      >
        <FileTypeIcon :icon-key="describeFile(item.file.name, item.file.type).iconKey" :size="28" />
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-medium text-gray-900 dark:text-gray-100">
            {{ item.file.name }}
          </p>
          <p class="text-xs text-gray-600 dark:text-gray-400">
            {{ formatBytes(item.file.size) }}
            <template v-if="item.status === 'failed' && item.error">
              <span aria-hidden="true" class="mx-1">·</span>
              <span class="text-red-700 dark:text-red-300">{{ item.error }}</span>
            </template>
          </p>
        </div>
        <span
          class="inline-flex shrink-0 items-center gap-1 text-xs font-medium"
          :class="{
            'text-gray-600 dark:text-gray-400': item.status === 'queued',
            'text-sky-700 dark:text-sky-300': item.status === 'uploading',
            'text-emerald-700 dark:text-emerald-300': item.status === 'done',
            'text-red-700 dark:text-red-300': item.status === 'failed',
          }"
        >
          <Clock v-if="item.status === 'queued'" class="size-4" aria-hidden="true" />
          <Loader2
            v-else-if="item.status === 'uploading'"
            class="size-4 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          <CheckCircle2 v-else-if="item.status === 'done'" class="size-4" aria-hidden="true" />
          <XCircle v-else class="size-4" aria-hidden="true" />
          {{ STATUS_LABEL[item.status] }}
        </span>
      </li>
    </ul>

    <div class="mt-4 flex items-center justify-between gap-3">
      <button
        v-if="items.some((i) => i.status === 'done' || i.status === 'failed')"
        type="button"
        class="rounded text-sm text-gray-700 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:text-gray-300"
        @click="clearFinished"
      >
        Bersihkan daftar
      </button>
      <span v-else></span>
      <button
        type="button"
        class="rounded-lg bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
        @click="emit('close')"
      >
        {{ running ? 'Tutup, lanjut di latar belakang' : 'Tutup' }}
      </button>
    </div>
  </BaseModal>
</template>
