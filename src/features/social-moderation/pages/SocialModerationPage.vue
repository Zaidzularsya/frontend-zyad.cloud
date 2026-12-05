<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import PageHeader from '@/components/common/PageHeader.vue'
import { useToast } from '@/components/ui/toast'
import MediaStorageBar from '@/features/social-moderation/components/MediaStorageBar.vue'
import ModerationActionDialog from '@/features/social-moderation/components/ModerationActionDialog.vue'
import PostEditSettingsCard from '@/features/social-moderation/components/PostEditSettingsCard.vue'
import QuarantineTab from '@/features/social-moderation/components/QuarantineTab.vue'
import ReportTargetDetail from '@/features/social-moderation/components/ReportTargetDetail.vue'
import ReportTargetList from '@/features/social-moderation/components/ReportTargetList.vue'
import UserQuotaDialog from '@/features/social-moderation/components/UserQuotaDialog.vue'
import {
  useModerationActionMutation,
  useModerationQueueQuery,
  useModerationStorageQuery,
  usePurgeQuarantinedPostMutation,
} from '@/features/social-moderation/api/moderation.queries'
import type {
  ModerationActionKind,
  ModerationQueueItem,
  QuarantineItem,
  QueueFilters,
} from '@/features/social-moderation/types'
import { moderationErrorMessage, parseTargetParam } from '@/features/social-moderation/utils'
import { useAuthStore } from '@/stores/auth.store'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const toast = useToast()

const tab = ref<'reports' | 'quarantine' | 'settings'>('reports')
const filters = reactive<QueueFilters>({ status: 'open', target_type: '', reason: '' })
const canPurge = computed(() => auth.can('platform.social.purge'))

const queue = useModerationQueueQuery(
  () => filters.status,
  () => filters.target_type,
)
const storage = useModerationStorageQuery()
const items = computed(() => queue.data.value?.pages.flatMap((page) => page.items) ?? [])

// ?target=post:<id> comes from the e-mail link and opens that target directly.
const selected = ref(parseTargetParam(route.query.target))
watch(
  () => route.query.target,
  (value) => {
    selected.value = parseTargetParam(value)
  },
)
const selectedKey = computed(() =>
  selected.value ? `${selected.value.type}:${selected.value.id}` : null,
)

function select(item: ModerationQueueItem) {
  selected.value = { type: item.target_type, id: item.target_id }
  void router.replace({
    query: { ...route.query, target: `${item.target_type}:${item.target_id}` },
  })
}

function closeDetail() {
  selected.value = null
  const query = { ...route.query }
  delete query.target
  void router.replace({ query })
}

// --- moderation action dialog -------------------------------------------------------------
interface PendingAction {
  kind: ModerationActionKind | 'purge'
  id: string
}

const pending = ref<PendingAction | null>(null)
const dialogError = ref('')
const actionMutation = useModerationActionMutation()
const purgeMutation = usePurgeQuarantinedPostMutation()

const DIALOGS: Record<
  PendingAction['kind'],
  { title: string; description: string; confirm: string; danger: boolean }
> = {
  'restore-post': {
    title: 'Pulihkan postingan',
    description:
      'Postingan tampil lagi dan laporan yang terbuka ditutup. Foto yang masih di karantina akan dikembalikan; foto yang sudah dihapus permanen tidak bisa dipulihkan.',
    confirm: 'Pulihkan',
    danger: false,
  },
  'remove-post': {
    title: 'Hapus postingan',
    description: 'Postingan hilang dari feed dan fotonya masuk karantina. Bisa dipulihkan nanti.',
    confirm: 'Hapus',
    danger: true,
  },
  'restore-comment': {
    title: 'Pulihkan komentar',
    description: 'Komentar tampil lagi.',
    confirm: 'Pulihkan',
    danger: false,
  },
  'remove-comment': {
    title: 'Hapus komentar',
    description: 'Komentar diganti penanda bahwa moderator menghapusnya.',
    confirm: 'Hapus',
    danger: true,
  },
  suspend: {
    title: 'Suspend pengguna',
    description:
      'Pengguna tidak bisa memposting, berkomentar, menyukai, mengikuti, atau melapor. Kontennya hilang dari feed.',
    confirm: 'Suspend',
    danger: true,
  },
  unsuspend: {
    title: 'Cabut suspend',
    description: 'Pengguna bisa memakai fitur sosial lagi.',
    confirm: 'Cabut suspend',
    danger: false,
  },
  dismiss: {
    title: 'Abaikan laporan',
    description: 'Semua laporan terbuka pada target ini ditutup tanpa mengubah kontennya.',
    confirm: 'Abaikan',
    danger: false,
  },
  purge: {
    title: 'Hapus permanen file karantina',
    description: 'File dihapus dari penyimpanan dan tidak bisa dikembalikan.',
    confirm: 'Hapus permanen',
    danger: true,
  },
}

const dialog = computed(() => (pending.value ? DIALOGS[pending.value.kind] : null))
const dialogLoading = computed(
  () => actionMutation.isPending.value || purgeMutation.isPending.value,
)

function openAction(payload: { kind: ModerationActionKind; id: string }) {
  dialogError.value = ''
  pending.value = payload
}

function openPurge(item: QuarantineItem) {
  dialogError.value = ''
  pending.value = { kind: 'purge', id: item.post_id }
}

async function confirmAction(payload: { reason: string; until: string | null }) {
  const current = pending.value
  if (!current) return
  dialogError.value = ''
  try {
    if (current.kind === 'purge') {
      const result = await purgeMutation.mutateAsync({ postId: current.id, reason: payload.reason })
      toast.success(
        result.skipped > 0
          ? `${result.requested} file dijadwalkan dihapus. ${result.skipped} file belum di karantina dan dilewati.`
          : `${result.requested} file dijadwalkan dihapus permanen.`,
      )
    } else {
      await actionMutation.mutateAsync({
        kind: current.kind,
        id: current.id,
        reason: payload.reason,
        ...(current.kind === 'suspend' ? { until: payload.until } : {}),
      })
      toast.success('Tindakan moderasi tersimpan.')
    }
    pending.value = null
  } catch (error) {
    dialogError.value = moderationErrorMessage(error, 'Tindakan gagal. Coba lagi.')
  }
}

const quotaUserId = ref<string | null>(null)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="Moderasi Sosial"
      description="Tinjau laporan postingan, komentar, dan pengguna, lalu kelola foto di karantina."
    />

    <MediaStorageBar :usage="storage.data.value" />

    <div class="flex gap-1 border-b dark:border-gray-800" role="tablist">
      <button
        type="button"
        role="tab"
        data-test="tab-reports"
        :aria-selected="tab === 'reports'"
        class="-mb-px border-b-2 px-4 py-2 text-sm font-medium"
        :class="
          tab === 'reports'
            ? 'border-indigo-500 text-indigo-600'
            : 'border-transparent text-gray-500'
        "
        @click="tab = 'reports'"
      >
        Laporan
      </button>
      <button
        type="button"
        role="tab"
        data-test="tab-quarantine"
        :aria-selected="tab === 'quarantine'"
        class="-mb-px border-b-2 px-4 py-2 text-sm font-medium"
        :class="
          tab === 'quarantine'
            ? 'border-indigo-500 text-indigo-600'
            : 'border-transparent text-gray-500'
        "
        @click="tab = 'quarantine'"
      >
        Karantina
      </button>
      <button
        type="button"
        role="tab"
        data-test="tab-settings"
        :aria-selected="tab === 'settings'"
        class="-mb-px border-b-2 px-4 py-2 text-sm font-medium"
        :class="
          tab === 'settings'
            ? 'border-indigo-500 text-indigo-600'
            : 'border-transparent text-gray-500'
        "
        @click="tab = 'settings'"
      >
        Pengaturan
      </button>
    </div>

    <div v-if="tab === 'reports'" class="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <ReportTargetList
        v-model:filters="filters"
        :items="items"
        :selected-key="selectedKey"
        :loading="queue.isLoading.value"
        :has-more="Boolean(queue.hasNextPage.value)"
        :loading-more="queue.isFetchingNextPage.value"
        @select="select"
        @load-more="queue.fetchNextPage()"
      />
      <ReportTargetDetail
        v-if="selected"
        :id="selected.id"
        :key="selectedKey ?? ''"
        :type="selected.type"
        @action="openAction"
        @quota="quotaUserId = $event"
        @close="closeDetail"
      />
      <p
        v-else
        class="hidden rounded-xl border border-dashed p-6 text-center text-sm text-gray-500 lg:block"
      >
        Pilih laporan di sebelah kiri untuk melihat isi dan riwayatnya.
      </p>
    </div>

    <QuarantineTab v-else-if="tab === 'quarantine'" :can-purge="canPurge" @purge="openPurge" />

    <PostEditSettingsCard v-else />

    <ModerationActionDialog
      v-if="dialog"
      :open="Boolean(pending)"
      :title="dialog.title"
      :description="dialog.description"
      :confirm-label="dialog.confirm"
      :tone="dialog.danger ? 'danger' : 'default'"
      :with-until="pending?.kind === 'suspend'"
      :confirm-phrase="pending?.kind === 'purge' ? 'HAPUS' : ''"
      :loading="dialogLoading"
      :error-message="dialogError"
      @confirm="confirmAction"
      @cancel="pending = null"
    />

    <UserQuotaDialog
      :user-id="quotaUserId"
      @close="quotaUserId = null"
      @saved="quotaUserId = null"
    />
  </div>
</template>
