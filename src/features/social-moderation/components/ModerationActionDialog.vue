<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    confirmLabel: string
    tone?: 'danger' | 'default'
    /** Show the optional "suspend until" field. */
    withUntil?: boolean
    /** When set, the user must type this exact text before confirming. */
    confirmPhrase?: string
    loading?: boolean
    errorMessage?: string
  }>(),
  { tone: 'default', description: '', confirmPhrase: '', errorMessage: '' },
)

const emit = defineEmits<{
  (e: 'confirm', payload: { reason: string; until: string | null }): void
  (e: 'cancel'): void
}>()

const reason = ref('')
const until = ref('')
const phrase = ref('')

watch(
  () => props.open,
  (open) => {
    if (open) {
      reason.value = ''
      until.value = ''
      phrase.value = ''
    }
  },
)

const trimmedReason = computed(() => reason.value.trim())
const untilIso = computed(() => (until.value ? new Date(until.value).toISOString() : null))
const untilInPast = computed(() =>
  Boolean(untilIso.value && new Date(untilIso.value) <= new Date()),
)
const phraseOk = computed(() => !props.confirmPhrase || phrase.value === props.confirmPhrase)
const canSubmit = computed(
  () => trimmedReason.value.length > 0 && !untilInPast.value && phraseOk.value && !props.loading,
)

function submit() {
  if (!canSubmit.value) return
  emit('confirm', { reason: trimmedReason.value, until: untilIso.value })
}
</script>

<template>
  <BaseModal :open="open" :title="title" @close="emit('cancel')">
    <form class="space-y-4" @submit.prevent="submit">
      <p v-if="description" class="text-sm text-gray-600 dark:text-gray-300">{{ description }}</p>

      <label class="block text-sm font-medium text-gray-700 dark:text-gray-200">
        Alasan (wajib)
        <textarea
          v-model="reason"
          data-test="dialog-reason"
          rows="3"
          maxlength="500"
          required
          class="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
          placeholder="Tulis alasan tindakan ini. Alasan masuk ke audit log."
        ></textarea>
        <span class="mt-0.5 block text-xs font-normal text-gray-500">
          {{ reason.length }}/500
        </span>
      </label>

      <label v-if="withUntil" class="block text-sm font-medium text-gray-700 dark:text-gray-200">
        Berlaku sampai (opsional)
        <input
          v-model="until"
          data-test="dialog-until"
          type="datetime-local"
          class="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
        />
        <span class="mt-0.5 block text-xs font-normal text-gray-500">
          Kosongkan untuk suspend tanpa batas waktu.
        </span>
        <span v-if="untilInPast" class="mt-0.5 block text-xs font-normal text-red-600">
          Tanggal harus di masa depan.
        </span>
      </label>

      <label
        v-if="confirmPhrase"
        class="block text-sm font-medium text-gray-700 dark:text-gray-200"
      >
        Ketik <strong>{{ confirmPhrase }}</strong> untuk melanjutkan
        <input
          v-model="phrase"
          data-test="dialog-phrase"
          type="text"
          autocomplete="off"
          class="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
        />
      </label>

      <p v-if="errorMessage" role="alert" class="text-sm text-red-600">{{ errorMessage }}</p>

      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <BaseButton variant="outline" :disabled="loading" @click="emit('cancel')">Batal</BaseButton>
        <BaseButton
          type="submit"
          data-test="dialog-confirm"
          :variant="tone === 'danger' ? 'danger' : 'primary'"
          :disabled="!canSubmit"
        >
          {{ loading ? 'Memproses...' : confirmLabel }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
