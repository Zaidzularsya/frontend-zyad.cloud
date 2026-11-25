<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Check, ChevronDown } from 'lucide-vue-next'

import TextField from '@/components/form/TextField.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BankLogo from '@/features/settlement/components/BankLogo.vue'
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
      closeList()
    }
  },
)

// Listbox bank: tombol + panel inline (bukan popup absolut agar tidak terpotong overflow modal).
const listOpen = ref(false)
const query = ref('')
const activeIndex = ref(0)
const searchEl = ref<HTMLInputElement | null>(null)
const triggerEl = ref<HTMLButtonElement | null>(null)
const selectedBank = computed(() => props.banks.find((b) => b.code === bankCode.value))
const filteredBanks = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return props.banks
  return props.banks.filter(
    (b) => b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q),
  )
})

const activeOptionId = computed(() => {
  const bank = filteredBanks.value[activeIndex.value]
  return bank ? `bank-opt-${bank.code}` : undefined
})

function openList() {
  listOpen.value = true
  query.value = ''
  const idx = props.banks.findIndex((b) => b.code === bankCode.value)
  activeIndex.value = Math.max(idx, 0)
  void nextTick(() => searchEl.value?.focus())
}

function closeList(refocus = false) {
  listOpen.value = false
  query.value = ''
  // Fokus ada di input pencarian yang akan hilang; kembalikan ke pemicu.
  if (refocus) void nextTick(() => triggerEl.value?.focus())
}

function pickBank(code: string) {
  bankCode.value = code
  closeList(true)
}

function onSearchKeydown(event: KeyboardEvent) {
  const last = filteredBanks.value.length - 1
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    activeIndex.value = Math.min(activeIndex.value + 1, last)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = Math.max(activeIndex.value - 1, 0)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const bank = filteredBanks.value[activeIndex.value]
    if (bank) pickBank(bank.code)
  } else if (event.key === 'Escape') {
    // Tutup listbox saja, jangan ikut menutup modal.
    event.preventDefault()
    event.stopPropagation()
    closeList(true)
  }
}

watch(query, () => {
  activeIndex.value = 0
})

watch(activeIndex, () => {
  void nextTick(() => {
    const el = activeOptionId.value ? document.getElementById(activeOptionId.value) : null
    el?.scrollIntoView?.({ block: 'nearest' })
  })
})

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
      <div>
        <span
          id="bank-label"
          class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300"
          >Bank</span
        >
        <button
          ref="triggerEl"
          type="button"
          name="bank_code"
          aria-haspopup="listbox"
          :aria-expanded="listOpen"
          aria-labelledby="bank-label bank-value"
          :class="[
            selectClass,
            'flex items-center justify-between gap-2 text-left',
            { 'border-red-500': errors.bank_code },
          ]"
          @click="listOpen ? closeList(true) : openList()"
        >
          <span v-if="selectedBank" class="flex min-w-0 items-center gap-2">
            <BankLogo
              :code="selectedBank.code"
              :bank-name="selectedBank.name"
              size="sm"
              decorative
            />
            <span id="bank-value" class="truncate">{{ selectedBank.name }}</span>
          </span>
          <span v-else id="bank-value" class="text-gray-500">Pilih bank</span>
          <ChevronDown class="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
        </button>
        <div v-if="listOpen" class="mt-2 rounded-lg border bg-white p-2 dark:bg-gray-950">
          <input
            ref="searchEl"
            v-model="query"
            type="text"
            aria-label="Cari bank"
            placeholder="Cari bank..."
            autocomplete="off"
            role="combobox"
            aria-expanded="true"
            aria-controls="bank-listbox"
            :aria-activedescendant="activeOptionId"
            :class="selectClass"
            @keydown="onSearchKeydown"
          />
          <ul
            id="bank-listbox"
            role="listbox"
            aria-labelledby="bank-label"
            class="mt-2 max-h-56 overflow-y-auto"
          >
            <li
              v-for="(b, i) in filteredBanks"
              :id="`bank-opt-${b.code}`"
              :key="b.code"
              role="option"
              :data-code="b.code"
              :aria-selected="b.code === bankCode"
              class="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm"
              :class="i === activeIndex ? 'bg-gray-100 dark:bg-gray-800' : ''"
              @click="pickBank(b.code)"
              @mousemove="activeIndex = i"
            >
              <BankLogo :code="b.code" :bank-name="b.name" size="sm" decorative />
              <span class="min-w-0 flex-1 truncate">{{ b.name }}</span>
              <Check v-if="b.code === bankCode" class="h-4 w-4 text-brand-600" aria-hidden="true" />
            </li>
            <li v-if="filteredBanks.length === 0" class="px-2 py-2 text-sm text-gray-500">
              Bank tidak ditemukan.
            </li>
          </ul>
        </div>
        <span v-if="errors.bank_code" class="mt-1 block text-xs text-red-600">{{
          errors.bank_code
        }}</span>
      </div>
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
