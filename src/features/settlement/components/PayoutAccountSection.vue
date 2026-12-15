<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight, Plus } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { useToast } from '@/components/ui/toast'
import { apiErrorBody } from '@/features/profile/utils/errors'
import type { Bank, PayoutOverview } from '@/features/settlement/api/settlement.api'
import {
  useCancelPayoutAccountMutation,
  useSubmitPayoutAccountMutation,
} from '@/features/settlement/api/settlement.queries'
import BankCard from '@/features/settlement/components/BankCard.vue'
import BankLogo from '@/features/settlement/components/BankLogo.vue'
import { formatMaskedNumber } from '@/features/settlement/config/banks'
import PayoutAccountFormModal, {
  type PayoutAccountFormPayload,
} from '@/features/settlement/components/PayoutAccountFormModal.vue'
import type { Tone } from '@/components/ui/tone'

const props = defineProps<{
  overview: PayoutOverview | undefined
  canManage: boolean
  banks: Bank[]
}>()

const toast = useToast()
const submitMutation = useSubmitPayoutAccountMutation()
const cancelMutation = useCancelPayoutAccountMutation()
const formOpen = ref(false)

const verified = computed(() => props.overview?.verified ?? null)
const pending = computed(() => props.overview?.pending ?? null)
const history = computed(() => props.overview?.history ?? [])

// Hanya relevan bila belum ada pengajuan baru dan penolakan lebih baru dari rekening terverifikasi.
const lastRejected = computed(() => {
  if (pending.value) return null
  const rejected = history.value.find((h) => h.status === 'rejected')
  if (!rejected) return null
  if (
    verified.value &&
    Date.parse(rejected.submitted_at) <= Date.parse(verified.value.submitted_at)
  )
    return null
  return rejected
})

const statusMeta: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'Menunggu verifikasi', tone: 'warning' },
  verified: { label: 'Terverifikasi', tone: 'success' },
  rejected: { label: 'Ditolak', tone: 'danger' },
  cancelled: { label: 'Dibatalkan', tone: 'neutral' },
  superseded: { label: 'Digantikan', tone: 'neutral' },
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(
    new Date(value),
  )
}

function errorMessage(e: unknown, fallback: string) {
  const body = apiErrorBody(e)
  if (body?.code === 'PAYOUT_ACCOUNT_PENDING_EXISTS') {
    return 'Masih ada pengajuan rekening yang menunggu verifikasi.'
  }
  return body?.message || fallback
}

async function submit(payload: PayoutAccountFormPayload) {
  try {
    await submitMutation.mutateAsync(payload)
    toast.success('Rekening diajukan. Menunggu verifikasi.')
    formOpen.value = false
  } catch (e) {
    toast.error(errorMessage(e, 'Gagal mengajukan rekening.'))
  }
}

async function cancel(id: string) {
  try {
    await cancelMutation.mutateAsync(id)
    toast.success('Pengajuan dibatalkan.')
  } catch (e) {
    toast.error(errorMessage(e, 'Gagal membatalkan pengajuan.'))
  }
}
</script>

<template>
  <section class="space-y-3" aria-labelledby="payout-heading">
    <h2 id="payout-heading" class="text-sm font-semibold">Rekening pencairan</h2>

    <div v-if="verified" class="space-y-1">
      <BankCard
        :bank-code="verified.bank_code"
        :bank-name="verified.bank_name"
        :account-number="verified.account_number"
        :holder-name="verified.account_holder_name"
        state="verified"
        revealable
      >
        <template #badge><StatusBadge tone="success" label="Terverifikasi" /></template>
      </BankCard>
    </div>

    <div v-if="pending" class="space-y-1">
      <p v-if="verified" class="text-xs font-medium text-gray-500 dark:text-gray-400">
        Pengajuan baru
      </p>
      <BankCard
        :bank-code="pending.bank_code"
        :bank-name="pending.bank_name"
        :account-number="pending.account_number"
        :holder-name="pending.account_holder_name"
        state="pending"
        revealable
      >
        <template #badge><StatusBadge tone="warning" label="Menunggu verifikasi" /></template>
      </BankCard>
    </div>

    <template v-if="!verified && !pending">
      <button
        v-if="canManage"
        type="button"
        class="flex aspect-[1.586/1] w-full max-w-sm flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-4 text-center text-gray-600 outline-none hover:bg-gray-50 focus-visible:ring-4 focus-visible:ring-brand-100 dark:text-gray-300 dark:hover:bg-gray-800 dark:focus-visible:ring-brand-900"
        @click="formOpen = true"
      >
        <Plus class="h-6 w-6" aria-hidden="true" />
        <span class="text-sm font-medium">Tambah rekening pencairan</span>
        <span class="max-w-[16rem] text-xs text-gray-500 dark:text-gray-400"
          >Setoran hanya bisa dikirim ke rekening yang sudah diverifikasi</span
        >
      </button>
      <div
        v-else
        class="flex aspect-[1.586/1] w-full max-w-sm flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-4 text-center text-gray-500 dark:text-gray-400"
      >
        <p class="text-sm font-medium">Belum ada rekening pencairan</p>
        <p class="max-w-[16rem] text-xs">
          Setoran hanya bisa dikirim ke rekening yang sudah diverifikasi
        </p>
      </div>
    </template>

    <p
      v-if="lastRejected"
      role="alert"
      class="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/15 dark:text-red-300"
    >
      Pengajuan terakhir ditolak<template v-if="lastRejected.review_note">
        : {{ lastRejected.review_note }}</template
      >
    </p>

    <div v-if="canManage" class="flex flex-wrap items-center gap-2">
      <BaseButton
        variant="outline"
        :disabled="!!pending"
        :aria-describedby="pending ? 'payout-pending-hint' : undefined"
        @click="formOpen = true"
        >{{ verified ? 'Ganti rekening' : 'Ajukan rekening' }}</BaseButton
      >
      <BaseButton
        v-if="pending"
        variant="outline"
        :disabled="cancelMutation.isPending.value"
        @click="cancel(pending.id)"
        >Batalkan</BaseButton
      >
      <p v-if="pending" id="payout-pending-hint" class="text-xs text-gray-500">
        Masih ada pengajuan yang menunggu verifikasi
      </p>
    </div>

    <details v-if="history.length > 0" class="group rounded-xl border bg-white dark:bg-gray-900">
      <summary
        class="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm font-medium outline-none focus-visible:ring-4 focus-visible:ring-brand-100 dark:focus-visible:ring-brand-900 [&::-webkit-details-marker]:hidden"
      >
        <span class="flex items-center gap-2">
          <ChevronRight
            class="h-4 w-4 text-gray-500 transition-transform group-open:rotate-90"
            aria-hidden="true"
          />
          Riwayat pengajuan rekening
        </span>
        <span
          data-testid="history-count"
          class="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >{{ history.length }}</span
        >
      </summary>
      <ul class="divide-y border-t text-sm">
        <li v-for="h in history" :key="h.id" class="space-y-1 px-4 py-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="flex min-w-0 items-center gap-2">
              <BankLogo :code="h.bank_code" :bank-name="h.bank_name" size="sm" />
              <span class="min-w-0">
                <span class="block truncate" :title="h.bank_name"
                  >{{ h.bank_name }} {{ formatMaskedNumber(h.account_number) }}</span
                >
                <span class="block text-xs text-gray-500 dark:text-gray-400"
                  >a.n. {{ h.account_holder_name }} · diajukan
                  {{ formatDate(h.submitted_at) }}</span
                >
              </span>
            </span>
            <StatusBadge
              :tone="statusMeta[h.status]?.tone ?? 'neutral'"
              :label="statusMeta[h.status]?.label ?? h.status"
            />
          </div>
          <p
            v-if="h.review_note"
            data-testid="history-note"
            class="break-words pl-14 text-xs text-gray-600 dark:text-gray-300"
          >
            Catatan tim Zyad<template v-if="h.reviewed_at">
              ({{ formatDate(h.reviewed_at) }})</template
            >: {{ h.review_note }}
          </p>
        </li>
      </ul>
    </details>

    <PayoutAccountFormModal
      :open="formOpen"
      :banks="banks"
      :submitting="submitMutation.isPending.value"
      @close="formOpen = false"
      @submit="submit"
    />
  </section>
</template>
