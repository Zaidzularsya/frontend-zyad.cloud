<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import { useToast } from '@/components/ui/toast'
import type { MailSender, MailSenderSlot } from '../api/mail.api'
import { useMailMutations } from '../api/mail.queries'
import { mailApiErrorMessage, mailFieldErrors, senderDisplay } from '../mail-format'

const props = defineProps<{ open: boolean; slot: MailSenderSlot | null }>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved', sender: MailSender): void
  (e: 'need-transport'): void
}>()

const toast = useToast()
const mutations = useMailMutations()

const FROM_HELP =
  'Domain harus sudah diverifikasi di penyedia SMTP (SPF/DKIM), jika tidak email bisa masuk spam atau ditolak.'
const REPLY_HELP =
  'Alamat ini harus bisa menerima email (mis. sudah diteruskan lewat Cloudflare Email Routing). Balasan pelanggan dikirim ke sini.'

const form = reactive({
  from_name: '',
  from_email: '',
  reply_to_name: '',
  reply_to_email: '',
  is_active: true,
})
const fieldErrors = ref<Record<string, string>>({})
const banner = ref('')
const needTransport = ref(false)

const label = computed(() => props.slot?.label ?? '')
const isEdit = computed(() => !!props.slot?.sender)
const isPending = computed(() => mutations.saveSender.isPending.value)

const preview = computed(() => {
  const from = form.from_email.trim()
  if (!from) return ''
  const reply = form.reply_to_email.trim() || from
  return `Penerima akan melihat: ${senderDisplay(form.from_name, from)}. Tombol Balas akan menuju ${reply}.`
})

// Fokus kembali ke pemicu setelah modal ditutup (BaseModal tidak mengelola fokus).
let opener: HTMLElement | null = null
// Setelah simpan sukses atau pindah ke modal transport, fokus diambil modal/halaman lain.
let refocusOnClose = true
const FIELD_NAMES = ['from_name', 'from_email', 'reply_to_name', 'reply_to_email']
const FIELD_IDS: Record<string, string> = {
  from_name: 'ms-from-name',
  from_email: 'ms-from-email',
  reply_to_name: 'ms-reply-name',
  reply_to_email: 'ms-reply-email',
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      refocusOnClose = true
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
      const s = props.slot?.sender
      form.from_name = s?.from_name ?? ''
      form.from_email = s?.from_email ?? ''
      form.reply_to_name = s?.reply_to_name ?? ''
      form.reply_to_email = s?.reply_to_email ?? ''
      form.is_active = s?.is_active ?? true
      fieldErrors.value = {}
      banner.value = ''
      needTransport.value = false
    } else {
      const target = refocusOnClose ? opener : null
      opener = null
      if (target) void nextTick(() => target.focus())
    }
  },
  { immediate: true },
)

function describedBy(field: string, extra?: string): string | undefined {
  const ids = [fieldErrors.value[field] ? `${FIELD_IDS[field]}-error` : '', extra ?? '']
  return ids.filter(Boolean).join(' ') || undefined
}

function validate(): boolean {
  const errs: Record<string, string> = {}
  if (!form.from_email.trim()) errs.from_email = 'wajib diisi'
  fieldErrors.value = errs
  return Object.keys(errs).length === 0
}

function isTransportRequired(e: unknown): boolean {
  const res = (e as { response?: { status?: number; data?: { code?: string } } }).response
  return res?.status === 409 && res.data?.code === 'MAIL_TRANSPORT_REQUIRED'
}

function goTransport() {
  refocusOnClose = false
  emit('need-transport')
}

async function submit() {
  if (isPending.value || !props.slot) return
  banner.value = ''
  needTransport.value = false
  if (!validate()) return
  try {
    const saved = await mutations.saveSender.mutateAsync({
      category: props.slot.category,
      payload: {
        from_email: form.from_email.trim(),
        from_name: form.from_name.trim(),
        reply_to_email: form.reply_to_email.trim(),
        reply_to_name: form.reply_to_name.trim(),
        is_active: form.is_active,
      },
    })
    toast.success('Pengirim disimpan')
    refocusOnClose = false
    emit('saved', saved)
  } catch (e) {
    const fields = mailFieldErrors(e)
    if (Object.keys(fields).length > 0) {
      fieldErrors.value = fields
      // Pesan untuk field tanpa input tidak boleh hilang.
      banner.value = Object.entries(fields)
        .filter(([k]) => !FIELD_NAMES.includes(k))
        .map(([, m]) => m)
        .join(' ')
    } else {
      banner.value = mailApiErrorMessage(e)
      needTransport.value = isTransportRequired(e)
    }
  }
}

const INPUT =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900'
const HELP = 'mt-1 text-xs text-gray-500 dark:text-gray-400'
</script>

<template>
  <BaseModal
    :open="open"
    :title="`${isEdit ? 'Ubah' : 'Atur'} pengirim · ${label}`"
    @close="emit('close')"
  >
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <div v-if="banner" role="alert" class="space-y-2 text-sm text-red-600 dark:text-red-400">
        <p>{{ banner }}</p>
        <BaseButton v-if="needTransport" variant="outline" @click="goTransport">
          Atur server SMTP
        </BaseButton>
      </div>

      <div>
        <label for="ms-from-name" class="mb-1 block text-sm font-medium">Nama pengirim</label>
        <input
          id="ms-from-name"
          v-model="form.from_name"
          type="text"
          :class="INPUT"
          :aria-invalid="!!fieldErrors.from_name"
          :aria-describedby="describedBy('from_name')"
        />
        <p v-if="fieldErrors.from_name" id="ms-from-name-error" class="mt-1 text-xs text-red-600">
          {{ fieldErrors.from_name }}
        </p>
      </div>

      <div>
        <label for="ms-from-email" class="mb-1 block text-sm font-medium">Email pengirim</label>
        <input
          id="ms-from-email"
          v-model="form.from_email"
          type="email"
          autocomplete="off"
          placeholder="noreply@example.test"
          :class="INPUT"
          :aria-invalid="!!fieldErrors.from_email"
          :aria-describedby="describedBy('from_email', 'ms-from-email-help')"
        />
        <p id="ms-from-email-help" :class="HELP">{{ FROM_HELP }}</p>
        <p v-if="fieldErrors.from_email" id="ms-from-email-error" class="mt-1 text-xs text-red-600">
          {{ fieldErrors.from_email }}
        </p>
      </div>

      <div>
        <label for="ms-reply-name" class="mb-1 block text-sm font-medium">
          Nama balasan (opsional)
        </label>
        <input
          id="ms-reply-name"
          v-model="form.reply_to_name"
          type="text"
          :class="INPUT"
          :aria-invalid="!!fieldErrors.reply_to_name"
          :aria-describedby="describedBy('reply_to_name')"
        />
        <p
          v-if="fieldErrors.reply_to_name"
          id="ms-reply-name-error"
          class="mt-1 text-xs text-red-600"
        >
          {{ fieldErrors.reply_to_name }}
        </p>
      </div>

      <div>
        <label for="ms-reply-email" class="mb-1 block text-sm font-medium">
          Email balasan (opsional)
        </label>
        <input
          id="ms-reply-email"
          v-model="form.reply_to_email"
          type="email"
          autocomplete="off"
          :class="INPUT"
          :aria-invalid="!!fieldErrors.reply_to_email"
          :aria-describedby="describedBy('reply_to_email', 'ms-reply-email-help')"
        />
        <p id="ms-reply-email-help" :class="HELP">{{ REPLY_HELP }}</p>
        <p
          v-if="fieldErrors.reply_to_email"
          id="ms-reply-email-error"
          class="mt-1 text-xs text-red-600"
        >
          {{ fieldErrors.reply_to_email }}
        </p>
      </div>

      <p
        v-if="preview"
        id="ms-preview"
        class="rounded-lg bg-gray-50 p-3 text-sm text-gray-700 dark:bg-gray-800 dark:text-gray-300"
      >
        {{ preview }}
      </p>

      <label class="flex items-center gap-2 text-sm">
        <input v-model="form.is_active" type="checkbox" class="size-4 rounded border-gray-300" />
        Aktif
      </label>

      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <BaseButton variant="outline" @click="emit('close')">Batal</BaseButton>
        <BaseButton type="submit" :disabled="isPending">
          {{ isPending ? 'Menyimpan...' : 'Simpan' }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
