<script setup lang="ts">
import { ref, watch } from 'vue'

import TextField from '@/components/form/TextField.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import type { Bank } from '@/features/settlement/api/settlement.api'
import { payoutAccountSchema } from '@/features/settlement/schemas/payout-account.schema'

export interface PayoutAccountFormPayload {
  bank_code: string
  account_number: string
  account_holder_name: string
  note?: string
}

const props = withDefaults(
  defineProps<{
    open: boolean
    banks: Bank[]
    title?: string
    submitting?: boolean
    requireNote?: boolean
  }>(),
  { title: 'Ajukan rekening', submitting: false, requireNote: false },
)
const emit = defineEmits<{ close: []; submit: [payload: PayoutAccountFormPayload] }>()

const bankCode = ref('')
const accountNumber = ref('')
const holderName = ref('')
const note = ref('')
const errors = ref<Record<string, string>>({})

watch(
  () => props.open,
  (open) => {
    if (open) {
      bankCode.value = ''
      accountNumber.value = ''
      holderName.value = ''
      note.value = ''
      errors.value = {}
    }
  },
)

function submit() {
  const result = payoutAccountSchema.safeParse({
    bank_code: bankCode.value,
    account_number: accountNumber.value,
    account_holder_name: holderName.value,
  })
  const next: Record<string, string> = {}
  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = String(issue.path[0])
      if (!next[key]) next[key] = issue.message
    }
  }
  if (props.requireNote && !note.value.trim()) next.note = 'Catatan wajib diisi'
  errors.value = next
  if (!result.success || Object.keys(next).length > 0) return
  emit('submit', props.requireNote ? { ...result.data, note: note.value.trim() } : result.data)
}

const selectClass =
  'w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100 dark:bg-gray-950 dark:focus:ring-brand-900'
</script>

<template>
  <BaseModal :open="open" :title="title" @close="emit('close')">
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <label class="block">
        <span class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">Bank</span>
        <select
          v-model="bankCode"
          name="bank_code"
          :class="[selectClass, { 'border-red-500': errors.bank_code }]"
        >
          <option value="">Pilih bank</option>
          <option v-for="b in banks" :key="b.code" :value="b.code">{{ b.name }}</option>
        </select>
        <span v-if="errors.bank_code" class="mt-1 block text-xs text-red-600">{{
          errors.bank_code
        }}</span>
      </label>
      <TextField
        v-model="accountNumber"
        name="account_number"
        label="Nomor rekening"
        autocomplete="off"
        :error="errors.account_number"
      />
      <TextField
        v-model="holderName"
        name="account_holder_name"
        label="Nama pemilik rekening"
        autocomplete="off"
        :error="errors.account_holder_name"
      />
      <TextField
        v-if="requireNote"
        v-model="note"
        name="note"
        label="Catatan"
        :error="errors.note"
      />
      <div class="flex justify-end gap-2">
        <BaseButton variant="outline" type="button" @click="emit('close')">Batal</BaseButton>
        <BaseButton type="submit" :disabled="submitting">Simpan</BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
