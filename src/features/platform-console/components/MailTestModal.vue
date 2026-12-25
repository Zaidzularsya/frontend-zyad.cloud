<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import { useAuthStore } from '@/stores/auth.store'
import type { MailCategory, MailTestResult } from '../api/mail.api'
import { useMailMutations } from '../api/mail.queries'
import { useModalFocusReturn } from '../composables/useModalFocusReturn'
import { mailApiErrorMessage, mailErrorMessage } from '../mail-format'

export type MailTestTarget =
  | { kind: 'transport'; id: string }
  | { kind: 'category'; category: MailCategory; label: string }

const props = defineProps<{ open: boolean; target: MailTestTarget | null }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const auth = useAuthStore()
const mutations = useMailMutations()

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const to = ref('')
const toError = ref('')
const fromEmail = ref('')
const fromError = ref('')
const result = ref<MailTestResult | null>(null)
const requestError = ref('')
const pending = ref(false)
const toInput = ref<HTMLInputElement | null>(null)
// Naik tiap modal dibuka atau target berganti; hasil request lama diabaikan bila nomornya tidak cocok.
let seq = 0

// Modal sering dibuka otomatis setelah simpan server SMTP, tanpa pemicu klik: fokus ke input.
useModalFocusReturn(() => props.open, toInput)

const subtitle = computed(() =>
  props.target?.kind === 'category' ? props.target.label : 'Server SMTP',
)

watch(
  [() => props.open, () => props.target],
  ([open]) => {
    seq++
    if (!open) return
    pending.value = false
    to.value = auth.user?.email ?? ''
    toError.value = ''
    fromEmail.value = ''
    fromError.value = ''
    result.value = null
    requestError.value = ''
  },
  { immediate: true },
)

async function submit() {
  if (pending.value || !props.target) return
  result.value = null
  requestError.value = ''
  const recipient = to.value.trim()
  if (!EMAIL_RE.test(recipient)) {
    toError.value = 'Alamat email tidak valid'
    return
  }
  toError.value = ''
  const senderFrom = props.target.kind === 'transport' ? fromEmail.value.trim() : ''
  if (senderFrom && !EMAIL_RE.test(senderFrom)) {
    fromError.value = 'Alamat email pengirim tidak valid'
    return
  }
  fromError.value = ''
  pending.value = true
  const mySeq = ++seq
  const stale = () => mySeq !== seq || !props.open
  try {
    const t = props.target
    const res =
      t.kind === 'transport'
        ? await mutations.testTransport.mutateAsync({
            id: t.id,
            to: recipient,
            fromEmail: senderFrom || undefined,
          })
        : await mutations.testSender.mutateAsync({ category: t.category, to: recipient })
    if (!stale()) result.value = res
  } catch (e) {
    if (!stale()) requestError.value = mailApiErrorMessage(e)
  } finally {
    if (!stale()) pending.value = false
  }
}

const INPUT =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900'
</script>

<template>
  <BaseModal :open="open" title="Kirim email uji" @close="emit('close')">
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <p class="text-sm text-gray-500 dark:text-gray-400">{{ subtitle }}</p>

      <div>
        <label for="mtest-to" class="mb-1 block text-sm font-medium">Kirim ke</label>
        <input
          id="mtest-to"
          ref="toInput"
          v-model="to"
          type="email"
          autocomplete="off"
          :class="INPUT"
          :aria-invalid="!!toError"
          :aria-describedby="toError ? 'mtest-to-error' : undefined"
        />
        <p v-if="toError" id="mtest-to-error" class="mt-1 text-xs text-red-600">{{ toError }}</p>
      </div>

      <div v-if="target?.kind === 'transport'">
        <label for="mtest-from" class="mb-1 block text-sm font-medium">
          Kirim dari (From email, opsional)
        </label>
        <input
          id="mtest-from"
          v-model="fromEmail"
          type="email"
          autocomplete="off"
          placeholder="Contoh: noreply@domain-terverifikasi.com"
          :class="INPUT"
          :aria-invalid="!!fromError"
          :aria-describedby="fromError ? 'mtest-from-error mtest-from-help' : 'mtest-from-help'"
        />
        <p id="mtest-from-help" class="mt-1 text-xs text-gray-500 dark:text-gray-400">
          Kosongkan untuk memakai pengirim kategori aktif atau bawaan server. Isi manual bila
          username SMTP bukan alamat email (seperti Sumopod).
        </p>
        <p v-if="fromError" id="mtest-from-error" class="mt-1 text-xs text-red-600">
          {{ fromError }}
        </p>
      </div>

      <div aria-live="polite" class="space-y-2 text-sm">
        <p v-if="requestError" role="alert" class="text-red-600 dark:text-red-400">
          {{ requestError }}
        </p>
        <p v-else-if="result?.status === 'ok'" class="text-green-700 dark:text-green-400">
          Email uji terkirim.{{ result.message_id ? ` Message ID: ${result.message_id}` : '' }}
        </p>
        <template v-else-if="result?.status === 'failed'">
          <p class="text-red-600 dark:text-red-400">
            Gagal: {{ mailErrorMessage(result.error ?? '') }}
          </p>
          <details v-if="result.error" class="text-xs text-gray-600 dark:text-gray-400">
            <summary class="cursor-pointer">Detail teknis</summary>
            <pre class="mt-1 whitespace-pre-wrap break-all">{{ result.error }}</pre>
          </details>
        </template>
      </div>

      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <BaseButton variant="outline" @click="emit('close')">Tutup</BaseButton>
        <BaseButton type="submit" :disabled="pending">
          {{ pending ? 'Mengirim…' : 'Kirim' }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
