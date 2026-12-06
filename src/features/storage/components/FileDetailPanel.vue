<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { formatDate } from '@/lib/utils'
import { storageApi, type StorageObject } from '../api/storage.api'
import { describeFile, ORIGIN_LABEL } from '../utils/fileTypes'
import { isSafeDownloadUrl } from '../utils/downloadUrl'
import { formatBytes } from '../utils/formatBytes'
import FileTypeIcon from './FileTypeIcon.vue'

const props = defineProps<{
  file: StorageObject
  canManage: boolean
  busy: boolean
  hideClose?: boolean
  /** Berubah tiap panel dibuka; memuat ulang URL pratinjau (presigned) walau file sama. */
  openKey?: number
}>()
const emit = defineEmits<{
  close: []
  download: []
  delete: []
  'change-access': [cls: 'public' | 'private']
  'copy-link': []
}>()

const info = computed(() => describeFile(props.file.filename, props.file.mime_type))
const isPdf = computed(() => info.value.iconKey === 'pdf')
const previewKind = computed<'image' | 'video' | 'audio' | 'pdf' | 'icon'>(() => {
  if (isPdf.value) return 'pdf'
  const c = info.value.category
  return c === 'image' || c === 'video' || c === 'audio' ? c : 'icon'
})

const previewUrl = ref<string | null>(null)
const previewState = ref<'loading' | 'ready' | 'failed' | 'none'>('none')

// Respons lama dibuang bila file sudah berganti saat permintaan masih berjalan.
let requestToken = 0
watch(
  () => [props.file.id, props.openKey] as const,
  async ([id]) => {
    const token = ++requestToken
    previewUrl.value = null
    if (previewKind.value === 'icon') {
      previewState.value = 'none'
      return
    }
    previewState.value = 'loading'
    try {
      const res = await storageApi.download(id, 'inline')
      if (token !== requestToken) return
      // Hanya URL aman (https) yang boleh masuk ke src/href.
      if (!isSafeDownloadUrl(res.download_url)) {
        previewState.value = 'failed'
        return
      }
      previewUrl.value = res.download_url
      previewState.value = 'ready'
    } catch {
      if (token !== requestToken) return
      previewState.value = 'failed'
    }
  },
  { immediate: true },
)

const nextAccess = computed<'public' | 'private'>(() =>
  props.file.class === 'public' ? 'private' : 'public',
)
const canChangeAccess = computed(() => props.file.origin === 'manual' && props.canManage)
const canCopy = computed(() => props.file.class === 'public' && !!props.file.public_url)

const meta = computed(() => [
  { label: 'Tipe', value: info.value.typeLabel },
  { label: 'Ukuran', value: formatBytes(props.file.size_bytes) },
  { label: 'Pemilik', value: props.file.owner_name?.trim() || 'Tidak diketahui' },
  { label: 'Diunggah', value: formatDate(props.file.created_at) },
  { label: 'Asal', value: ORIGIN_LABEL[props.file.origin] },
  { label: 'Akses', value: props.file.class === 'public' ? 'Publik' : 'Privat' },
])

const btn =
  'rounded-lg px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:opacity-60'
const btnSecondary = `${btn} border border-gray-300 text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800`
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <div class="relative min-h-0 flex-1">
      <div
        data-testid="detail-body"
        tabindex="0"
        role="region"
        aria-label="Detail file"
        class="scroll-hidden flex h-full flex-col gap-4 overflow-y-auto p-5 pb-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600"
      >
        <div class="flex items-start justify-between gap-3">
          <h2
            class="min-w-0 line-clamp-2 break-all text-base font-semibold text-gray-900 dark:text-gray-100"
            :title="file.filename"
          >
            {{ file.filename }}
          </h2>
          <button
            v-if="!hideClose"
            type="button"
            data-testid="detail-close"
            aria-label="Tutup detail"
            class="shrink-0 rounded-lg p-1.5 text-gray-600 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:text-gray-300 dark:hover:bg-gray-800"
            @click="emit('close')"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M6 6l12 12M18 6L6 18"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </div>

        <div
          class="flex items-center justify-center overflow-hidden rounded-xl bg-gray-50 p-3 dark:bg-gray-800/60"
          :class="previewKind === 'pdf' && previewState === 'ready' ? 'min-h-16' : 'min-h-32'"
          data-testid="preview"
        >
          <span
            v-if="previewState === 'loading'"
            class="h-32 w-full animate-pulse rounded-lg bg-gray-200 motion-reduce:animate-none dark:bg-gray-700"
          />
          <p v-else-if="previewState === 'failed'" class="text-sm text-gray-700 dark:text-gray-300">
            Pratinjau tidak tersedia
          </p>
          <img
            v-else-if="previewState === 'ready' && previewKind === 'image'"
            :src="previewUrl!"
            :alt="`Pratinjau ${file.filename}`"
            class="max-h-48 max-w-full rounded-lg object-contain"
          />
          <video
            v-else-if="previewState === 'ready' && previewKind === 'video'"
            :src="previewUrl!"
            controls
            class="max-h-48 w-full rounded-lg"
          />
          <audio
            v-else-if="previewState === 'ready' && previewKind === 'audio'"
            :src="previewUrl!"
            controls
            class="w-full"
          />
          <a
            v-else-if="previewState === 'ready' && previewKind === 'pdf'"
            :href="previewUrl!"
            target="_blank"
            rel="noopener noreferrer"
            class="text-sm font-medium text-sky-800 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:text-sky-300"
          >
            Buka di tab baru
          </a>
          <FileTypeIcon v-else :icon-key="info.iconKey" :size="52" show-label />
        </div>

        <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          <template v-for="m in meta" :key="m.label">
            <dt class="text-gray-600 dark:text-gray-400">{{ m.label }}</dt>
            <dd class="break-words text-gray-900 dark:text-gray-100">{{ m.value }}</dd>
          </template>
        </dl>
      </div>
      <div
        class="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-white to-transparent dark:from-gray-900"
        aria-hidden="true"
      />
    </div>

    <div
      data-testid="detail-actions"
      class="flex shrink-0 flex-col gap-2 border-t border-gray-200 p-4 dark:border-gray-800"
    >
      <button
        type="button"
        :disabled="busy"
        :class="`${btn} bg-sky-700 text-white hover:bg-sky-800`"
        @click="emit('download')"
      >
        Unduh
      </button>
      <button
        v-if="canCopy"
        type="button"
        :disabled="busy"
        :class="btnSecondary"
        @click="emit('copy-link')"
      >
        Salin link
      </button>
      <button
        v-if="canChangeAccess"
        type="button"
        :disabled="busy"
        :class="btnSecondary"
        @click="emit('change-access', nextAccess)"
      >
        Ubah akses ke {{ nextAccess === 'public' ? 'publik' : 'privat' }}
      </button>
      <button
        v-if="canManage"
        type="button"
        :disabled="busy"
        :class="`${btn} border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950`"
        @click="emit('delete')"
      >
        Hapus file
      </button>
    </div>
  </div>
</template>

<style scoped>
.scroll-hidden {
  scrollbar-width: none;
}
.scroll-hidden::-webkit-scrollbar {
  display: none;
}
</style>
