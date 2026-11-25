<script setup lang="ts">
import { computed, ref } from 'vue'
import { ShieldCheck } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import DataPagination from '@/components/ui/DataPagination.vue'
import { useToast } from '@/components/ui/toast'
import { apiErrorBody } from '@/features/profile/utils/errors'
import type { PendingPayoutAccount } from '@/features/settlement/api/settlement.api'
import BankLogo from '@/features/settlement/components/BankLogo.vue'
import {
  usePendingPayoutAccountsQuery,
  useRejectPayoutAccountMutation,
  useVerifyPayoutAccountMutation,
} from '@/features/settlement/api/settlement.queries'

const toast = useToast()

const page = ref(1)
const perPage = ref(20)
const query = usePendingPayoutAccountsQuery(
  computed(() => ({ page: page.value, per_page: perPage.value })),
)
const rows = computed(() => query.data.value?.data ?? [])
const total = computed(() => query.data.value?.meta?.total ?? 0)

const verifyMutation = useVerifyPayoutAccountMutation()
const rejectMutation = useRejectPayoutAccountMutation()

const verifying = ref<PendingPayoutAccount | null>(null)
const rejecting = ref<PendingPayoutAccount | null>(null)
const rejectNote = ref('')

function openReject(row: PendingPayoutAccount) {
  rejectNote.value = ''
  rejecting.value = row
}

function failure(e: unknown, fallback: string) {
  return apiErrorBody(e)?.message || fallback
}

async function confirmVerify() {
  if (!verifying.value) return
  try {
    await verifyMutation.mutateAsync({ id: verifying.value.id })
    toast.success('Rekening diverifikasi.')
  } catch (e) {
    toast.error(failure(e, 'Gagal memverifikasi rekening.'))
  } finally {
    verifying.value = null
  }
}

async function confirmReject() {
  const note = rejectNote.value.trim()
  if (!rejecting.value || !note) return
  try {
    await rejectMutation.mutateAsync({ id: rejecting.value.id, note })
    toast.success('Pengajuan rekening ditolak.')
    rejecting.value = null
  } catch (e) {
    toast.error(failure(e, 'Gagal menolak pengajuan.'))
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(
    new Date(value),
  )
}
</script>

<template>
  <BaseCard class="!p-0">
    <div v-if="query.isPending.value" class="p-12 text-center text-sm text-gray-500">
      Memuat data...
    </div>
    <div v-else-if="rows.length === 0" class="p-12 text-center text-sm text-gray-500">
      <ShieldCheck class="mx-auto mb-3 size-8 text-gray-300" />
      Tidak ada pengajuan rekening yang menunggu verifikasi.
    </div>
    <div v-else class="overflow-x-auto">
      <table class="w-full min-w-[720px] text-left text-sm">
        <thead class="border-b bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-900">
          <tr>
            <th class="px-5 py-3">Organisasi</th>
            <th class="px-5 py-3">Rekening</th>
            <th class="px-5 py-3">Diajukan</th>
            <th class="px-5 py-3"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.id" class="border-b last:border-0">
            <td class="px-5 py-3 font-medium">{{ r.organization_name }}</td>
            <td class="px-5 py-3">
              <p class="flex items-center gap-2">
                <BankLogo :code="r.bank_code" :bank-name="r.bank_name" size="sm" />
                {{ r.bank_name }}
              </p>
              <p class="tabular-nums">{{ r.account_number }}</p>
              <p class="text-xs text-gray-500">a.n. {{ r.account_holder_name }}</p>
            </td>
            <td class="px-5 py-3">{{ formatDate(r.submitted_at) }}</td>
            <td class="px-5 py-3 text-right">
              <div class="flex justify-end gap-2">
                <BaseButton
                  variant="outline"
                  :data-testid="`reject-${r.id}`"
                  @click="openReject(r)"
                >
                  Tolak
                </BaseButton>
                <BaseButton :data-testid="`verify-${r.id}`" @click="verifying = r">
                  Verifikasi
                </BaseButton>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="total > 0" class="border-t p-3">
      <DataPagination
        v-model:page="page"
        v-model:per-page="perPage"
        :total="total"
        item-label="pengajuan"
      />
    </div>
  </BaseCard>

  <ConfirmDialog
    :open="!!verifying"
    title="Verifikasi rekening"
    :message="
      verifying
        ? `Verifikasi rekening ${verifying.bank_name} ${verifying.account_number} a.n. ${verifying.account_holder_name} milik ${verifying.organization_name}? Rekening ini akan menjadi tujuan setoran.`
        : ''
    "
    confirm-label="Ya, verifikasi"
    :loading="verifyMutation.isPending.value"
    @confirm="confirmVerify"
    @cancel="verifying = null"
  />

  <BaseModal :open="!!rejecting" title="Tolak pengajuan rekening" @close="rejecting = null">
    <label class="block space-y-1 text-sm">
      <span class="font-medium">Alasan penolakan (wajib)</span>
      <textarea
        v-model="rejectNote"
        name="reject_note"
        rows="3"
        maxlength="500"
        class="w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:bg-gray-950"
      />
    </label>
    <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <BaseButton variant="outline" @click="rejecting = null">Batal</BaseButton>
      <BaseButton
        variant="danger"
        data-testid="confirm-reject"
        :disabled="!rejectNote.trim() || rejectMutation.isPending.value"
        @click="confirmReject"
      >
        Tolak pengajuan
      </BaseButton>
    </div>
  </BaseModal>
</template>
