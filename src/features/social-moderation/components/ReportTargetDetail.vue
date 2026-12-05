<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import PostRevisions from '@/features/social-moderation/components/PostRevisions.vue'
import { moderationApi } from '@/features/social-moderation/api/moderation.api'
import { useModerationTargetQuery } from '@/features/social-moderation/api/moderation.queries'
import type { ModerationActionKind, ModerationTargetType } from '@/features/social-moderation/types'
import {
  MODERATION_STATE_LABELS,
  TARGET_TYPE_LABELS,
  reasonLabel,
} from '@/features/social-moderation/utils'
import { formatDate } from '@/lib/utils'

const props = defineProps<{ type: ModerationTargetType; id: string }>()

const emit = defineEmits<{
  (e: 'action', payload: { kind: ModerationActionKind; id: string }): void
  (e: 'quota', userId: string): void
  (e: 'close'): void
}>()

const query = useModerationTargetQuery(
  () => props.type,
  () => props.id,
)
const target = computed(() => query.data.value ?? null)

const stateLabel = computed(() =>
  target.value
    ? (MODERATION_STATE_LABELS[target.value.moderation_state] ?? target.value.moderation_state)
    : '',
)

// A suspend/quota action always targets the account behind the content.
const userId = computed(() => {
  if (!target.value) return null
  return target.value.target_type === 'user'
    ? target.value.target_id
    : (target.value.author?.id ?? null)
})

const openReport = computed(() => target.value?.reports.find((r) => r.status === 'open') ?? null)

// A post hidden automatically needs an explicit restore or remove; dismissing
// would leave it hidden and out of the queue (the API answers 409).
const canDismiss = computed(
  () => !!openReport.value && target.value?.moderation_state !== 'hidden_pending_review',
)
// For a user target `moderation_state` is `active` or `suspended`; for posts and
// comments the author's state is not in the response, so both actions stay.
const canSuspend = computed(
  () => target.value?.target_type !== 'user' || target.value.moderation_state !== 'suspended',
)
const canUnsuspend = computed(
  () => target.value?.target_type !== 'user' || target.value.moderation_state === 'suspended',
)

const canRestore = computed(() => {
  const t = target.value
  if (!t || t.target_type === 'user' || t.deleted_by_author) return false
  return t.moderation_state !== 'visible'
})
const canRemove = computed(() => {
  const t = target.value
  if (!t || t.target_type === 'user') return false
  return t.moderation_state !== 'removed' && !t.deleted_by_author
})

function restoreKind(): ModerationActionKind {
  return target.value?.target_type === 'comment' ? 'restore-comment' : 'restore-post'
}
function removeKind(): ModerationActionKind {
  return target.value?.target_type === 'comment' ? 'remove-comment' : 'remove-post'
}

// Photos have no public URL, so they are fetched with the authenticated client and shown
// through object URLs. Every URL is revoked when the selection changes or the panel unmounts.
// A video shows its poster (thumb variant) first; the MP4 (large variant, up to ~100 MB)
// is only downloaded when the moderator presses play.
const photoUrls = ref<Record<string, string>>({})
const photoErrors = ref<Record<string, boolean>>({})
const videoUrls = ref<Record<string, string>>({})
const videoLoading = ref<Record<string, boolean>>({})
let loadToken = 0

function revokePhotos() {
  for (const url of Object.values(photoUrls.value)) URL.revokeObjectURL(url)
  for (const url of Object.values(videoUrls.value)) URL.revokeObjectURL(url)
  photoUrls.value = {}
  photoErrors.value = {}
  videoUrls.value = {}
  videoLoading.value = {}
}

async function playVideo(id: string) {
  if (videoUrls.value[id] || videoLoading.value[id]) return
  const token = loadToken
  videoLoading.value = { ...videoLoading.value, [id]: true }
  try {
    const blob = await moderationApi.mediaBlob(id, 'large')
    if (token !== loadToken) return
    videoUrls.value = { ...videoUrls.value, [id]: URL.createObjectURL(blob) }
  } catch {
    if (token !== loadToken) return
    photoErrors.value = { ...photoErrors.value, [id]: true }
  } finally {
    if (token === loadToken) videoLoading.value = { ...videoLoading.value, [id]: false }
  }
}

watch(
  () => [props.type, props.id, target.value?.photos.map((p) => p.id).join(',')] as const,
  async () => {
    revokePhotos()
    const token = ++loadToken
    for (const photo of target.value?.photos ?? []) {
      try {
        const blob = await moderationApi.mediaBlob(
          photo.id,
          photo.kind === 'video' ? 'thumb' : 'large',
        )
        if (token !== loadToken) return
        photoUrls.value = { ...photoUrls.value, [photo.id]: URL.createObjectURL(blob) }
      } catch {
        if (token !== loadToken) return
        photoErrors.value = { ...photoErrors.value, [photo.id]: true }
      }
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  loadToken++
  revokePhotos()
})
</script>

<template>
  <section class="space-y-4 rounded-xl border p-4 dark:border-gray-800" aria-live="polite">
    <div class="flex items-start justify-between gap-2">
      <h2 class="font-semibold text-gray-900 dark:text-gray-100">
        Detail {{ TARGET_TYPE_LABELS[type].toLowerCase() }}
      </h2>
      <button type="button" class="text-sm text-gray-500 hover:underline" @click="emit('close')">
        Tutup
      </button>
    </div>

    <p v-if="query.isLoading.value" class="text-sm text-gray-500">Memuat detail...</p>
    <p v-else-if="query.isError.value || !target" class="text-sm text-red-600">
      Target tidak ditemukan atau gagal dimuat.
    </p>

    <template v-else>
      <div>
        <p class="whitespace-pre-line text-sm text-gray-900 dark:text-gray-100">
          {{ target.body || '(tanpa teks)' }}
        </p>
        <p class="mt-2 text-xs text-gray-600 dark:text-gray-300">
          <span v-if="target.author">
            Penulis: {{ target.author.name
            }}<span v-if="target.author.username"> (@{{ target.author.username }})</span>
          </span>
          <span v-if="target.page"> · Diposting sebagai halaman {{ target.page.name }}</span>
        </p>
        <p class="mt-1 text-xs text-gray-600 dark:text-gray-300">
          Status: {{ stateLabel }}
          <span v-if="target.deleted_by_author"> · Dihapus oleh penulis</span>
        </p>
      </div>

      <div v-if="target.photos.length" class="grid grid-cols-2 gap-2">
        <figure
          v-for="photo in target.photos"
          :key="photo.id"
          class="overflow-hidden rounded-lg border dark:border-gray-800"
        >
          <template v-if="photo.kind === 'video' && !photoErrors[photo.id]">
            <video
              v-if="videoUrls[photo.id]"
              :src="videoUrls[photo.id]"
              :poster="photoUrls[photo.id]"
              :width="photo.width"
              :height="photo.height"
              controls
              autoplay
              class="h-auto w-full bg-black"
            />
            <div v-else-if="photoUrls[photo.id]" class="relative">
              <img
                :src="photoUrls[photo.id]"
                :width="photo.width"
                :height="photo.height"
                alt="Poster video dalam laporan"
                class="h-auto w-full"
              />
              <button
                type="button"
                :data-test="`play-video-${photo.id}`"
                :disabled="videoLoading[photo.id]"
                class="absolute inset-x-2 bottom-2 rounded-lg bg-black/70 px-3 py-2 text-xs font-medium text-white"
                @click="playVideo(photo.id)"
              >
                {{ videoLoading[photo.id] ? 'Memuat video...' : 'Putar video' }}
              </button>
            </div>
            <p v-else class="p-3 text-xs text-gray-500">Memuat video...</p>
          </template>
          <img
            v-else-if="photoUrls[photo.id]"
            :src="photoUrls[photo.id]"
            :width="photo.width"
            :height="photo.height"
            alt="Foto dalam laporan"
            class="h-auto w-full"
          />
          <p v-else-if="photoErrors[photo.id]" class="p-3 text-xs text-red-600">
            {{ photo.kind === 'video' ? 'Video' : 'Foto' }} tidak bisa dimuat.
          </p>
          <p v-else class="p-3 text-xs text-gray-500">Memuat foto...</p>
        </figure>
      </div>

      <div class="flex flex-wrap gap-2">
        <BaseButton
          v-if="canRestore"
          data-test="action-restore-post"
          @click="emit('action', { kind: restoreKind(), id: target.target_id })"
        >
          Pulihkan
        </BaseButton>
        <BaseButton
          v-if="canRemove"
          variant="danger"
          data-test="action-remove-post"
          @click="emit('action', { kind: removeKind(), id: target.target_id })"
        >
          Hapus
        </BaseButton>
        <BaseButton
          v-if="canDismiss"
          variant="outline"
          data-test="action-dismiss"
          @click="emit('action', { kind: 'dismiss', id: openReport!.id })"
        >
          Abaikan laporan
        </BaseButton>
      </div>

      <div v-if="userId" class="flex flex-wrap gap-2 border-t pt-3 dark:border-gray-800">
        <BaseButton
          v-if="canSuspend"
          variant="outline"
          data-test="action-suspend"
          @click="emit('action', { kind: 'suspend', id: userId })"
        >
          Suspend penulis
        </BaseButton>
        <BaseButton
          v-if="canUnsuspend"
          variant="outline"
          data-test="action-unsuspend"
          @click="emit('action', { kind: 'unsuspend', id: userId })"
        >
          Cabut suspend
        </BaseButton>
        <BaseButton variant="outline" data-test="action-quota" @click="emit('quota', userId)">
          Kuota foto
        </BaseButton>
      </div>

      <div>
        <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">
          Laporan ({{ target.reports.length }})
        </h3>
        <ul class="mt-2 space-y-2">
          <li
            v-for="report in target.reports"
            :key="report.id"
            class="rounded-lg bg-gray-50 p-2 text-xs dark:bg-gray-900"
          >
            <p class="font-medium">
              {{ reasonLabel(report.reason) }} · {{ report.reporter_name }} ·
              {{ formatDate(report.created_at) }}
            </p>
            <p v-if="report.note" class="mt-0.5">{{ report.note }}</p>
            <p class="mt-0.5 text-gray-500">
              {{
                report.status === 'open'
                  ? 'Belum ditangani'
                  : report.status === 'resolved'
                    ? 'Sudah ditindak'
                    : 'Diabaikan'
              }}
              <span v-if="report.resolution_note"> · {{ report.resolution_note }}</span>
            </p>
          </li>
        </ul>
      </div>

      <PostRevisions v-if="type === 'post'" :post-id="target.target_id" />

      <div v-if="target.history.length">
        <h3 class="text-sm font-semibold text-gray-900 dark:text-gray-100">Riwayat moderasi</h3>
        <ul class="mt-2 space-y-1.5 text-xs">
          <li v-for="(event, index) in target.history" :key="index">
            <span class="font-medium">{{ event.event }}</span> oleh
            {{ event.actor_name ?? 'sistem' }} · {{ formatDate(event.created_at) }}
            <span v-if="event.reason" class="block text-gray-600 dark:text-gray-300">
              {{ event.reason }}
            </span>
          </li>
        </ul>
      </div>
    </template>
  </section>
</template>
