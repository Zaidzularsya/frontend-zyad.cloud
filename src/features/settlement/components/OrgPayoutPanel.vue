<script setup lang="ts">
import { computed, ref } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useToast } from '@/components/ui/toast'
import { apiErrorBody } from '@/features/profile/utils/errors'
import PayoutAccountCard from '@/features/settlement/components/PayoutAccountCard.vue'
import PayoutAccountFormModal, {
  type PayoutAccountFormPayload,
} from '@/features/settlement/components/PayoutAccountFormModal.vue'
import {
  useAssignPayoutAccountMutation,
  useOrgPayoutAccountsQuery,
  usePlatformBanksQuery,
} from '@/features/settlement/api/settlement.queries'

const props = defineProps<{ organizationId: string }>()
const toast = useToast()

const accountsQuery = useOrgPayoutAccountsQuery(computed(() => props.organizationId))
const banksQuery = usePlatformBanksQuery()
const assignMutation = useAssignPayoutAccountMutation()

const verified = computed(() => accountsQuery.data.value?.verified ?? null)
const pending = computed(() => accountsQuery.data.value?.pending ?? null)
const formOpen = ref(false)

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
      <BaseButton variant="outline" data-testid="assign-account" @click="formOpen = true">
        Tetapkan rekening
      </BaseButton>
    </div>
    <p v-if="accountsQuery.isPending.value" class="text-gray-500">Memuat rekening...</p>
    <template v-else>
      <PayoutAccountCard
        v-if="verified"
        :account="verified"
        badge="Terverifikasi"
        badge-class="bg-green-100 text-green-700"
      />
      <p v-else class="text-gray-500">Belum ada rekening terverifikasi.</p>
      <PayoutAccountCard
        v-if="pending"
        :account="pending"
        badge="Menunggu verifikasi"
        badge-class="bg-amber-100 text-amber-700"
      />
    </template>
  </section>

  <PayoutAccountFormModal
    :open="formOpen"
    :banks="banksQuery.data.value ?? []"
    title="Tetapkan rekening"
    require-note
    :submitting="assignMutation.isPending.value"
    @close="formOpen = false"
    @submit="assign"
  />
</template>
