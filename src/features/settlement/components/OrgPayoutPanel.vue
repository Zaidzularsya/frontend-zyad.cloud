<script setup lang="ts">
import { computed, ref } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useToast } from '@/components/ui/toast'
import { apiErrorBody } from '@/features/profile/utils/errors'
import PayoutAccountCard from '@/features/settlement/components/PayoutAccountCard.vue'
import BankLogo from '@/features/settlement/components/BankLogo.vue'
import PayoutAccountFormModal, {
  type PayoutAccountFormPayload,
} from '@/features/settlement/components/PayoutAccountFormModal.vue'
import {
  useAssignPayoutAccountMutation,
  useOrgPayoutAccountsQuery,
  usePlatformBanksQuery,
} from '@/features/settlement/api/settlement.queries'

// canManage=false: tampilan baca saja (settlement.read); aksi tulis butuh settlement.manage.
const props = withDefaults(defineProps<{ organizationId: string; canManage?: boolean }>(), {
  canManage: false,
})
const toast = useToast()

const accountsQuery = useOrgPayoutAccountsQuery(computed(() => props.organizationId))
const banksQuery = usePlatformBanksQuery()
const assignMutation = useAssignPayoutAccountMutation()

// BE mengembalikan array semua rekening organisasi (terbaru dulu), bukan overview.
const accounts = computed(() => accountsQuery.data.value ?? [])
const verified = computed(() => accounts.value.find((a) => a.status === 'verified') ?? null)
const pending = computed(() => accounts.value.find((a) => a.status === 'pending') ?? null)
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

async function assign(payload: PayoutAccountFormPayload) {
  try {
    await assignMutation.mutateAsync({
      orgId: props.organizationId,
      payload: { ...payload, note: payload.note ?? '' },
    })
    toast.success('Rekening ditetapkan.')
    formOpen.value = false
  } catch (e) {
    toast.error(apiErrorBody(e)?.message || 'Gagal menetapkan rekening.')
  }
}
</script>

<template>
  <section class="space-y-3 rounded-lg border p-4">
    <div class="flex items-center justify-between gap-3">
      <h3 class="font-semibold">Rekening pencairan</h3>
      <BaseButton
        v-if="canManage"
        variant="outline"
        data-testid="assign-account"
        @click="formOpen = true"
      >
        Tetapkan rekening
      </BaseButton>
    </div>
    <p v-if="accountsQuery.isPending.value" class="text-gray-500">Memuat rekening...</p>
    <template v-else>
      <PayoutAccountCard
        v-if="verified"
        data-testid="verified-account"
        :account="verified"
        badge="Terverifikasi"
        badge-class="bg-green-100 text-green-700"
      />
      <p v-else class="text-gray-500">Belum ada rekening terverifikasi.</p>
      <PayoutAccountCard
        v-if="pending"
        data-testid="pending-account"
        :account="pending"
        badge="Menunggu verifikasi"
        badge-class="bg-amber-100 text-amber-700"
      />
      <div v-if="accounts.length > 0" class="space-y-2">
        <h4 class="text-sm font-semibold">Riwayat rekening</h4>
        <ul class="divide-y rounded-lg border text-sm">
          <li
            v-for="a in accounts"
            :key="a.id"
            data-testid="payout-history-row"
            class="space-y-1 p-3"
          >
            <div class="flex flex-wrap justify-between gap-2">
              <span class="flex min-w-0 items-center gap-2 break-words"
                ><BankLogo :code="a.bank_code" :bank-name="a.bank_name" size="sm" />
                <span class="min-w-0"
                  >{{ a.bank_name }} {{ a.account_number }} - {{ a.account_holder_name }}</span
                ></span
              >
              <span class="font-medium">{{ statusLabel[a.status] ?? a.status }}</span>
            </div>
            <p class="text-gray-500">
              Diajukan {{ formatDate(a.submitted_at) }}
              <template v-if="a.reviewed_at"> · Ditinjau {{ formatDate(a.reviewed_at) }}</template>
            </p>
            <p v-if="a.review_note" class="text-gray-500">Catatan: {{ a.review_note }}</p>
          </li>
        </ul>
      </div>
    </template>
  </section>

  <PayoutAccountFormModal
    v-if="canManage"
    :open="formOpen"
    :banks="banksQuery.data.value ?? []"
    title="Tetapkan rekening"
    require-note
    :submitting="assignMutation.isPending.value"
    @close="formOpen = false"
    @submit="assign"
  />
</template>
