<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RefreshCw, Search, RotateCcw, Slash } from 'lucide-vue-next'

import PermissionGate from '@/components/common/PermissionGate.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import type { Tone } from '@/components/ui/tone'
import {
  useCancelNotificationLogMutation,
  useNotificationLogsQuery,
  useRetryNotificationLogMutation,
} from '@/features/notifications/api/notifications.queries'
import type {
  NotificationChannel,
  NotificationLogResponse,
  NotificationLogStatus,
} from '@/features/notifications/api/notifications.api'
import DummyDataBadge from '@/features/platform-console/components/DummyDataBadge.vue'
import { dummyMailSent30d } from '@/features/platform-console/dummy/mail-sent-30d'
import { isConsoleDummyEnabled } from '@/features/platform-console/dummy/flag'
import { logSenderInfo } from '@/features/platform-console/mail-format'
import { formatDate } from '@/lib/utils'

const props = withDefaults(defineProps<{ initialStatus?: 'all' | NotificationLogStatus }>(), {
  initialStatus: 'all',
})

const showDummyCard = isConsoleDummyEnabled()

const pageSize = ref(10)
const offset = ref(0)
const search = ref('')
const channelFilter = ref<'all' | NotificationChannel>('all')
const statusFilter = ref<'all' | NotificationLogStatus>(props.initialStatus)
const confirmCancelOpen = ref(false)

watch(
  () => props.initialStatus,
  (status) => {
    statusFilter.value = status
  },
)
const eventTypeFilter = ref('')
const templateCodeFilter = ref('')
const organizationIdFilter = ref('')
const recipientUserIdFilter = ref('')
const selectedLogId = ref('')
const formError = ref('')

const listParams = computed(() => ({
  limit: pageSize.value,
  offset: offset.value,
  event_type: eventTypeFilter.value.trim() || undefined,
  template_code: templateCodeFilter.value.trim() || undefined,
  organization_id: organizationIdFilter.value.trim() || undefined,
  recipient_user_id: recipientUserIdFilter.value.trim() || undefined,
  channel: channelFilter.value === 'all' ? undefined : channelFilter.value,
  status: statusFilter.value === 'all' ? undefined : statusFilter.value,
}))

const logsQuery = useNotificationLogsQuery(listParams)
const retryLogMut = useRetryNotificationLogMutation()
const cancelLogMut = useCancelNotificationLogMutation()

const logs = computed(() => logsQuery.data.value?.data ?? [])
const meta = computed(() => logsQuery.data.value?.meta)
const selectedLog = computed<NotificationLogResponse | null>(() => {
  if (!selectedLogId.value) return null
  return logs.value.find((log) => log.id === selectedLogId.value) ?? null
})
const hasMore = computed(() => {
  const total = meta.value?.total
  if (typeof total === 'number') return offset.value + logs.value.length < total
  return (meta.value?.count ?? 0) >= pageSize.value
})
// Total belum tersedia dari API (P-12): "dari N" hanya muncul bila API mengirimnya.
const rangeLabel = computed(() => {
  const shown = filteredLogs.value.length
  if (!shown) return '0 log'
  const start = (meta.value?.offset ?? offset.value) + 1
  const range = `Menampilkan ${start}–${start + shown - 1}`
  const total = meta.value?.total
  return typeof total === 'number' ? `${range} dari ${total} log` : range
})

const filteredLogs = computed(() => {
  const term = search.value.trim().toLowerCase()
  return logs.value.filter((log) => {
    const matchesTerm =
      !term ||
      log.event_type?.toLowerCase().includes(term) ||
      log.template_code?.toLowerCase().includes(term) ||
      log.destination.toLowerCase().includes(term) ||
      log.recipient_email_snapshot?.toLowerCase().includes(term) ||
      log.recipient_name_snapshot?.toLowerCase().includes(term)
    return matchesTerm
  })
})

const statusLabels: Record<string, string> = {
  pending: 'Menunggu',
  processing: 'Diproses',
  sent: 'Terkirim',
  failed: 'Gagal',
  cancelled: 'Dibatalkan',
  dead: 'Gagal permanen',
}
const channelLabels: Record<string, string> = {
  email: 'Email',
  whatsapp: 'WhatsApp',
  in_app: 'Dalam aplikasi',
  discord: 'Discord',
}

function statusTone(status: string): Tone {
  if (status === 'sent') return 'success'
  if (status === 'failed' || status === 'dead') return 'danger'
  if (status === 'cancelled') return 'neutral'
  if (status === 'processing') return 'info'
  return 'warning'
}

function resetFilters() {
  search.value = ''
  channelFilter.value = 'all'
  statusFilter.value = 'all'
  eventTypeFilter.value = ''
  templateCodeFilter.value = ''
  organizationIdFilter.value = ''
  recipientUserIdFilter.value = ''
  offset.value = 0
}

function selectLog(log: NotificationLogResponse) {
  selectedLogId.value = log.id
  formError.value = ''
}

watch(
  logs,
  (items) => {
    if (!items.length) {
      selectedLogId.value = ''
      return
    }
    if (!selectedLogId.value) {
      selectedLogId.value = items[0]?.id ?? ''
      return
    }
    if (!items.some((item) => item.id === selectedLogId.value)) {
      selectedLogId.value = items[0]?.id ?? ''
    }
  },
  { immediate: true },
)

watch(
  [
    search,
    channelFilter,
    statusFilter,
    eventTypeFilter,
    templateCodeFilter,
    organizationIdFilter,
    recipientUserIdFilter,
    pageSize,
  ],
  () => {
    offset.value = 0
  },
)

async function retrySelectedLog() {
  if (!selectedLog.value) return
  formError.value = ''
  try {
    await retryLogMut.mutateAsync(selectedLog.value.id)
    await logsQuery.refetch()
  } catch (error) {
    console.error(error)
    formError.value = 'Pengiriman gagal diulang.'
  }
}

async function cancelSelectedLog() {
  if (!selectedLog.value) return
  confirmCancelOpen.value = false
  formError.value = ''
  try {
    await cancelLogMut.mutateAsync(selectedLog.value.id)
    await logsQuery.refetch()
  } catch (error) {
    console.error(error)
    formError.value = 'Pengiriman gagal dibatalkan.'
  }
}

function changeOffset(delta: number) {
  const next = offset.value + delta
  if (next < 0) return
  if (next > offset.value && !hasMore.value) return
  offset.value = next
}
</script>

<template>
  <div class="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
    <BaseCard class="min-w-0 !p-0">
      <div v-if="showDummyCard" class="flex items-center gap-4 border-b p-5">
        <div>
          <p class="text-xs uppercase tracking-wider text-gray-500">Email terkirim 30 hari</p>
          <p class="text-2xl font-semibold tabular-nums">
            {{ dummyMailSent30d.total.toLocaleString('id-ID') }}
          </p>
        </div>
        <DummyDataBadge pending-id="PB-02" />
      </div>

      <div class="flex flex-col gap-4 border-b p-5">
        <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <label class="relative w-full sm:w-72">
            <Search class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
            <input
              v-model="search"
              type="search"
              placeholder="Cari peristiwa, template, atau penerima"
              class="w-full rounded-lg border bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
            />
          </label>
          <select
            v-model="channelFilter"
            aria-label="Filter kanal"
            class="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950 sm:w-40"
          >
            <option value="all">Semua kanal</option>
            <option value="email">Email</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="in_app">Dalam aplikasi</option>
            <option value="discord">Discord</option>
          </select>
          <select
            v-model="statusFilter"
            aria-label="Filter status"
            class="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950 sm:w-40"
          >
            <option value="all">Semua status</option>
            <option value="pending">Menunggu</option>
            <option value="processing">Diproses</option>
            <option value="sent">Terkirim</option>
            <option value="failed">Gagal</option>
            <option value="cancelled">Dibatalkan</option>
            <option value="dead">Gagal permanen</option>
          </select>
        </div>
      </div>

      <div class="grid gap-3 border-b p-5 lg:grid-cols-2 xl:grid-cols-3">
        <input
          v-model="eventTypeFilter"
          type="text"
          placeholder="Jenis peristiwa"
          class="rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
        />
        <input
          v-model="templateCodeFilter"
          type="text"
          placeholder="Kode template"
          class="rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
        />
        <input
          v-model="organizationIdFilter"
          type="text"
          placeholder="ID organisasi"
          class="rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
        />
        <input
          v-model="recipientUserIdFilter"
          type="text"
          placeholder="ID pengguna penerima"
          class="rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
        />
        <div class="flex items-center gap-2 xl:justify-end">
          <BaseButton variant="secondary" @click="resetFilters">
            <RefreshCw class="size-4" /> Atur ulang filter
          </BaseButton>
        </div>
      </div>

      <div v-if="logsQuery.isPending.value" class="p-12 text-center text-sm text-gray-500">
        Memuat riwayat pengiriman...
      </div>
      <div v-else-if="logsQuery.isError.value" class="p-12 text-center">
        <p class="font-semibold text-red-700">Riwayat pengiriman gagal dimuat.</p>
        <button class="mt-2 text-sm font-medium text-brand-600" @click="logsQuery.refetch()">
          Coba lagi
        </button>
      </div>
      <div v-else>
        <div class="overflow-x-auto">
          <table class="min-w-full border-separate border-spacing-0">
            <thead>
              <tr class="text-left text-xs uppercase tracking-wider text-gray-500">
                <th class="border-b px-5 py-3">Status</th>
                <th class="border-b px-5 py-3">Peristiwa</th>
                <th class="border-b px-5 py-3">Template</th>
                <th class="border-b px-5 py-3">Penerima</th>
                <th class="border-b px-5 py-3">Dikirim dari</th>
                <th class="border-b px-5 py-3">Diperbarui</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="log in filteredLogs"
                :key="log.id"
                class="cursor-pointer align-top hover:bg-brand-50/30 dark:hover:bg-brand-950/20"
                :class="selectedLogId === log.id ? 'bg-brand-50/40 dark:bg-brand-950/30' : ''"
                @click="selectLog(log)"
              >
                <td class="border-b px-5 py-4">
                  <StatusBadge
                    :tone="statusTone(log.status)"
                    :label="statusLabels[log.status] ?? log.status"
                  />
                </td>
                <td class="border-b px-5 py-4">
                  <p class="font-medium">{{ log.event_type || '-' }}</p>
                  <p class="text-sm text-gray-500">
                    {{ channelLabels[log.channel] ?? log.channel }}
                  </p>
                </td>
                <td class="border-b px-5 py-4">
                  <p class="font-medium">{{ log.template_code || '-' }}</p>
                  <p class="text-sm text-gray-500">
                    percobaan {{ log.attempts }}/{{ log.max_attempts }}
                  </p>
                </td>
                <td class="border-b px-5 py-4">
                  <p class="font-medium">
                    {{ log.recipient_name_snapshot || log.recipient_email_snapshot || '-' }}
                  </p>
                  <p class="text-sm text-gray-500">{{ log.destination }}</p>
                </td>
                <td class="border-b px-5 py-4">
                  <template v-if="logSenderInfo(log)">
                    <p class="break-all font-medium">{{ logSenderInfo(log)!.from }}</p>
                    <p class="text-xs text-gray-500">{{ logSenderInfo(log)!.source }}</p>
                  </template>
                  <span v-else>-</span>
                </td>
                <td class="border-b px-5 py-4 text-sm text-gray-500">
                  {{ formatDate(log.updated_at) }}
                </td>
              </tr>
              <tr v-if="!filteredLogs.length">
                <td colspan="6">
                  <EmptyState
                    title="Tidak ada pengiriman"
                    description="Tidak ada riwayat yang cocok dengan filter Anda."
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="flex flex-col gap-3 border-t p-5 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-sm tabular-nums text-gray-500">{{ rangeLabel }}</p>
        <div class="flex flex-wrap items-center gap-2">
          <select
            v-model="pageSize"
            aria-label="Baris per halaman"
            class="rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
          >
            <option :value="5">5 / halaman</option>
            <option :value="10">10 / halaman</option>
            <option :value="20">20 / halaman</option>
          </select>
          <BaseButton variant="secondary" :disabled="offset <= 0" @click="changeOffset(-pageSize)">
            Sebelumnya
          </BaseButton>
          <BaseButton variant="secondary" :disabled="!hasMore" @click="changeOffset(pageSize)">
            Berikutnya
          </BaseButton>
        </div>
      </div>
    </BaseCard>

    <BaseCard class="min-w-0 space-y-4 self-start xl:sticky xl:top-6">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold">Detail pengiriman</h2>
          <p class="text-sm text-gray-500">Isi pesan, respons penyedia, dan tindakan.</p>
        </div>
        <StatusBadge
          v-if="selectedLog"
          :tone="statusTone(selectedLog.status)"
          :label="statusLabels[selectedLog.status] ?? selectedLog.status"
        />
      </div>

      <div v-if="selectedLog" class="space-y-4">
        <div class="rounded-xl border bg-gray-50 p-4 text-sm dark:bg-gray-900">
          <div class="grid gap-2">
            <div class="flex items-center justify-between gap-3">
              <span class="text-gray-500">Peristiwa</span>
              <span class="font-medium">{{ selectedLog.event_type || '-' }}</span>
            </div>
            <div class="flex items-center justify-between gap-3">
              <span class="text-gray-500">Template</span>
              <span class="font-medium">{{ selectedLog.template_code || '-' }}</span>
            </div>
            <div class="flex items-center justify-between gap-3">
              <span class="text-gray-500">Kanal</span>
              <span class="font-medium">{{
                channelLabels[selectedLog.channel] ?? selectedLog.channel
              }}</span>
            </div>
            <div class="flex items-center justify-between gap-3">
              <span class="text-gray-500">Tujuan</span>
              <span class="min-w-0 break-all text-right font-medium">{{
                selectedLog.destination
              }}</span>
            </div>
            <template v-if="logSenderInfo(selectedLog)">
              <div class="flex items-center justify-between gap-3">
                <span class="text-gray-500">Dikirim dari</span>
                <span class="min-w-0 break-all text-right font-medium">{{
                  logSenderInfo(selectedLog)!.from
                }}</span>
              </div>
              <div class="flex items-center justify-between gap-3">
                <span class="text-gray-500">Sumber</span>
                <span class="font-medium">{{ logSenderInfo(selectedLog)!.source }}</span>
              </div>
            </template>
          </div>
        </div>

        <div class="space-y-2 rounded-xl border bg-gray-50 p-4 dark:bg-gray-900">
          <p class="text-xs uppercase tracking-wider text-gray-500">Isi pesan</p>
          <pre class="whitespace-pre-wrap break-words text-sm text-gray-700 dark:text-gray-200">{{
            selectedLog.body
          }}</pre>
        </div>

        <div
          v-if="selectedLog.provider_response"
          class="space-y-2 rounded-xl border bg-gray-50 p-4 dark:bg-gray-900"
        >
          <p class="text-xs uppercase tracking-wider text-gray-500">Respons penyedia</p>
          <pre class="whitespace-pre-wrap break-words text-sm text-gray-700 dark:text-gray-200">{{
            JSON.stringify(selectedLog.provider_response, null, 2)
          }}</pre>
        </div>

        <p v-if="formError" class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {{ formError }}
        </p>

        <div class="flex flex-wrap gap-3">
          <PermissionGate permission="notification_log.retry">
            <BaseButton
              variant="secondary"
              class="flex-1 justify-center"
              :disabled="
                retryLogMut.isPending.value || !['pending', 'failed'].includes(selectedLog.status)
              "
              @click="retrySelectedLog"
            >
              <RotateCcw class="size-4" />
              {{ retryLogMut.isPending.value ? 'Memproses...' : 'Kirim ulang' }}
            </BaseButton>
          </PermissionGate>
          <PermissionGate permission="notification_log.cancel">
            <BaseButton
              variant="danger"
              class="flex-1 justify-center"
              :disabled="
                cancelLogMut.isPending.value ||
                ['sent', 'cancelled', 'dead'].includes(selectedLog.status)
              "
              @click="confirmCancelOpen = true"
            >
              <Slash class="size-4" />
              {{ cancelLogMut.isPending.value ? 'Memproses...' : 'Batalkan' }}
            </BaseButton>
          </PermissionGate>
        </div>
      </div>

      <div v-else class="rounded-xl border border-dashed p-8 text-center text-sm text-gray-500">
        Pilih pengiriman di daftar untuk melihat detail.
      </div>
    </BaseCard>

    <ConfirmDialog
      :open="confirmCancelOpen"
      title="Batalkan pengiriman"
      message="Pengiriman ini tidak akan dikirim. Lanjutkan?"
      confirm-label="Batalkan pengiriman"
      cancel-label="Kembali"
      tone="danger"
      :loading="cancelLogMut.isPending.value"
      @confirm="cancelSelectedLog"
      @cancel="confirmCancelOpen = false"
    />
  </div>
</template>
