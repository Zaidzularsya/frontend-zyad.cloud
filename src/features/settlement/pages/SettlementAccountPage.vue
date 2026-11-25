<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'

import PageHeader from '@/components/common/PageHeader.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import { useToast } from '@/components/ui/toast'
import { formatRupiah } from '@/features/crm/quotations/utils/quotation-editor'
import { apiErrorBody } from '@/features/profile/utils/errors'
import PayoutAccountCard from '@/features/settlement/components/PayoutAccountCard.vue'
import PayoutAccountFormModal, {
  type PayoutAccountFormPayload,
} from '@/features/settlement/components/PayoutAccountFormModal.vue'
import {
  useBanksQuery,
  useCancelPayoutAccountMutation,
  useOwnBalanceQuery,
  usePayoutAccountsQuery,
  useSubmitPayoutAccountMutation,
} from '@/features/settlement/api/settlement.queries'
import { useAuthStore } from '@/stores/auth.store'

const auth = useAuthStore()
const toast = useToast()

const balanceQuery = useOwnBalanceQuery()
const accountsQuery = usePayoutAccountsQuery()
const banksQuery = useBanksQuery()
const submitMutation = useSubmitPayoutAccountMutation()
const cancelMutation = useCancelPayoutAccountMutation()

const balance = computed(() => balanceQuery.data.value)
const overview = computed(() => accountsQuery.data.value)
const verified = computed(() => overview.value?.verified ?? null)
const pending = computed(() => overview.value?.pending ?? null)
const history = computed(() => overview.value?.history ?? [])
// Hanya relevan bila belum ada pengajuan baru yang menunggu.
const lastRejected = computed(() =>
  pending.value ? null : (history.value.find((h) => h.status === 'rejected') ?? null),
)

const canManage = computed(() => auth.can('payout_account.manage'))
const formOpen = ref(false)

const statusLabel: Record<string, string> = {
  pending: 'Menunggu verifikasi',
  verified: 'Terverifikasi',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
  superseded: 'Digantikan',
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
  <div class="space-y-6">
    <PageHeader
      title="Saldo & Rekening"
      description="Saldo pembayaran online dan rekening tujuan pencairan."
    >
      <BaseButton v-if="canManage" type="button" @click="formOpen = true"
        >Ajukan rekening</BaseButton
      >
    </PageHeader>

    <BaseCard>
      <p class="text-xs uppercase text-gray-500">Saldo</p>
      <p class="mt-1 text-2xl font-semibold tabular-nums">
        {{ balance ? formatRupiah(balance.balance) : '-' }}
      </p>
      <RouterLink
        :to="{ name: 'billing-settlement' }"
        class="mt-2 inline-block text-sm text-brand-600"
        >Lihat riwayat</RouterLink
      >
    </BaseCard>

    <div v-if="accountsQuery.isPending.value" class="text-sm text-gray-500">Memuat data...</div>
    <template v-else>
      <section class="space-y-3">
        <h2 class="text-sm font-semibold">Rekening pencairan</h2>
        <PayoutAccountCard
          v-if="verified"
          :account="verified"
          badge="Terverifikasi"
          badge-class="bg-green-50 text-green-700"
        />
        <BaseCard v-else class="text-sm text-gray-500">Belum ada rekening terverifikasi.</BaseCard>

        <PayoutAccountCard
          v-if="pending"
          :account="pending"
          badge="Menunggu verifikasi"
          badge-class="bg-amber-50 text-amber-700"
        >
          <div v-if="canManage" class="mt-3">
            <BaseButton
              variant="outline"
              type="button"
              :disabled="cancelMutation.isPending.value"
              @click="cancel(pending.id)"
              >Batalkan</BaseButton
            >
          </div>
        </PayoutAccountCard>

        <p v-if="lastRejected" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          Pengajuan terakhir ditolak<template v-if="lastRejected.review_note">
            : {{ lastRejected.review_note }}</template
          >
        </p>
      </section>

      <section v-if="history.length > 0" class="space-y-3">
        <h2 class="text-sm font-semibold">Riwayat pengajuan</h2>
        <BaseCard class="!p-0">
          <ul class="divide-y text-sm">
            <li v-for="h in history" :key="h.id" class="flex flex-wrap justify-between gap-2 p-4">
              <span>{{ h.bank_name }} {{ h.account_number }} - {{ h.account_holder_name }}</span>
              <span class="text-gray-500"
                >{{ statusLabel[h.status] ?? h.status }} - {{ formatDate(h.submitted_at) }}</span
              >
            </li>
          </ul>
        </BaseCard>
      </section>
    </template>

    <PayoutAccountFormModal
      :open="formOpen"
      :banks="banksQuery.data.value ?? []"
      :submitting="submitMutation.isPending.value"
      @close="formOpen = false"
      @submit="submit"
    />
  </div>
</template>
