<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import { useToast } from '@/components/ui/toast'
import type { MailSecurity, MailTransport } from '../api/mail.api'
import { useMailMutations } from '../api/mail.queries'
import { mailApiErrorMessage, mailFieldErrors } from '../mail-format'

const props = defineProps<{ open: boolean; transport: MailTransport | null }>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'saved', transport: MailTransport): void
}>()

const toast = useToast()
const mutations = useMailMutations()

const PORTS = [465, 587, 2525, 25]
const SECURITY_OPTIONS: Array<{ value: MailSecurity; label: string }> = [
  { value: 'ssl', label: 'SSL' },
  { value: 'starttls', label: 'STARTTLS' },
  { value: 'none', label: 'Tanpa' },
]
const MISMATCH_WARNING =
  'Port 465 biasanya memakai SSL, port 587 memakai STARTTLS. Kombinasi ini bisa membuat koneksi gagal.'

const form = reactive({
  name: '',
  host: '',
  port: 465,
  security: 'ssl' as MailSecurity,
  username: '',
  password: '',
  is_active: true,
})
const securityTouched = ref(false)
const fieldErrors = ref<Record<string, string>>({})
const banner = ref('')

const isEdit = computed(() => props.transport !== null)
const hasStoredPassword = computed(() => !!props.transport?.has_password)
const isPending = computed(
  () => mutations.createTransport.isPending.value || mutations.updateTransport.isPending.value,
)
const mismatch = computed(
  () =>
    (form.port === 465 && form.security !== 'ssl') ||
    (form.port === 587 && form.security === 'ssl'),
)

// Fokus kembali ke pemicu setelah modal ditutup (BaseModal tidak mengelola fokus).
let opener: HTMLElement | null = null
// Setelah simpan sukses halaman membuka modal lain; fokusnya diambil modal itu sendiri.
let refocusOnClose = true
const FIELD_NAMES = ['name', 'host', 'port', 'security', 'username', 'password']

watch(
  () => props.open,
  (open) => {
    if (open) {
      refocusOnClose = true
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
      const t = props.transport
      form.name = t?.name ?? ''
      form.host = t?.host ?? ''
      form.port = t?.port ?? 465
      form.security = t?.security ?? 'ssl'
      form.username = t?.username ?? ''
      form.password = ''
      form.is_active = t?.is_active ?? true
      securityTouched.value = isEdit.value
      fieldErrors.value = {}
      banner.value = ''
    } else {
      form.password = ''
      const target = refocusOnClose ? opener : null
      opener = null
      if (target) void nextTick(() => target.focus())
    }
  },
  { immediate: true },
)

function onPortChange() {
  if (securityTouched.value) return
  if (form.port === 465) form.security = 'ssl'
  else if (form.port === 587) form.security = 'starttls'
}

function describedBy(field: string): string | undefined {
  return fieldErrors.value[field] ? `mt-${field}-error` : undefined
}

function validate(): boolean {
  const errs: Record<string, string> = {}
  if (!form.name.trim()) errs.name = 'wajib diisi'
  if (!form.host.trim()) errs.host = 'wajib diisi'
  if (!form.username.trim()) errs.username = 'wajib diisi'
  if (!isEdit.value && !form.password) errs.password = 'wajib diisi'
  fieldErrors.value = errs
  return Object.keys(errs).length === 0
}

async function submit() {
  if (isPending.value) return
  banner.value = ''
  if (!validate()) return
  const payload = {
    name: form.name.trim(),
    host: form.host.trim(),
    port: form.port,
    security: form.security,
    username: form.username.trim(),
    // Saat mengubah, string kosong = pertahankan password tersimpan (jangan dihapus dari payload).
    password: form.password,
    is_active: form.is_active,
  }
  try {
    const saved = props.transport
      ? await mutations.updateTransport.mutateAsync({ id: props.transport.id, payload })
      : await mutations.createTransport.mutateAsync(payload)
    toast.success('Server SMTP disimpan')
    refocusOnClose = false
    emit('saved', saved)
  } catch (e) {
    const fields = mailFieldErrors(e)
    if (Object.keys(fields).length > 0) {
      fieldErrors.value = fields
      // Pesan untuk field tanpa input tidak boleh hilang.
      const orphan = Object.entries(fields)
        .filter(([k]) => !FIELD_NAMES.includes(k))
        .map(([, m]) => m)
      banner.value = orphan.join(' ')
    } else banner.value = mailApiErrorMessage(e)
  }
}

const INPUT =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900'
</script>

<template>
  <BaseModal
    :open="open"
    :title="isEdit ? 'Ubah server SMTP' : 'Tambah server SMTP'"
    @close="emit('close')"
  >
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <p v-if="banner" role="alert" class="text-sm text-red-600 dark:text-red-400">
        {{ banner }}
      </p>

      <div>
        <label for="mt-name" class="mb-1 block text-sm font-medium">Nama</label>
        <input
          id="mt-name"
          v-model="form.name"
          type="text"
          :class="INPUT"
          :aria-invalid="!!fieldErrors.name"
          :aria-describedby="describedBy('name')"
        />
        <p v-if="fieldErrors.name" id="mt-name-error" class="mt-1 text-xs text-red-600">
          {{ fieldErrors.name }}
        </p>
      </div>

      <div>
        <label for="mt-host" class="mb-1 block text-sm font-medium">Host</label>
        <input
          id="mt-host"
          v-model="form.host"
          type="text"
          autocomplete="off"
          placeholder="smtp.example.test"
          :class="INPUT"
          :aria-invalid="!!fieldErrors.host"
          :aria-describedby="describedBy('host')"
        />
        <p v-if="fieldErrors.host" id="mt-host-error" class="mt-1 text-xs text-red-600">
          {{ fieldErrors.host }}
        </p>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label for="mt-port" class="mb-1 block text-sm font-medium">Port</label>
          <select
            id="mt-port"
            v-model.number="form.port"
            :class="INPUT"
            :aria-invalid="!!fieldErrors.port"
            :aria-describedby="describedBy('port')"
            @change="onPortChange"
          >
            <option v-for="p in PORTS" :key="p" :value="p">{{ p }}</option>
          </select>
          <p v-if="fieldErrors.port" id="mt-port-error" class="mt-1 text-xs text-red-600">
            {{ fieldErrors.port }}
          </p>
        </div>
        <div>
          <label for="mt-security" class="mb-1 block text-sm font-medium">Keamanan</label>
          <select
            id="mt-security"
            v-model="form.security"
            :class="INPUT"
            :aria-invalid="!!fieldErrors.security"
            :aria-describedby="describedBy('security')"
            @change="securityTouched = true"
          >
            <option v-for="o in SECURITY_OPTIONS" :key="o.value" :value="o.value">
              {{ o.label }}
            </option>
          </select>
          <p v-if="fieldErrors.security" id="mt-security-error" class="mt-1 text-xs text-red-600">
            {{ fieldErrors.security }}
          </p>
        </div>
      </div>

      <p v-if="mismatch" class="text-sm text-amber-700 dark:text-amber-400">
        {{ MISMATCH_WARNING }}
      </p>

      <div>
        <label for="mt-username" class="mb-1 block text-sm font-medium">Username</label>
        <input
          id="mt-username"
          v-model="form.username"
          type="text"
          autocomplete="off"
          :class="INPUT"
          :aria-invalid="!!fieldErrors.username"
          :aria-describedby="describedBy('username')"
        />
        <p v-if="fieldErrors.username" id="mt-username-error" class="mt-1 text-xs text-red-600">
          {{ fieldErrors.username }}
        </p>
      </div>

      <div>
        <label for="mt-password" class="mb-1 block text-sm font-medium">Password</label>
        <input
          id="mt-password"
          v-model="form.password"
          type="password"
          autocomplete="new-password"
          :class="INPUT"
          :aria-invalid="!!fieldErrors.password"
          :aria-describedby="
            [
              fieldErrors.password ? 'mt-password-error' : '',
              hasStoredPassword ? 'mt-password-hint' : '',
            ]
              .filter(Boolean)
              .join(' ') || undefined
          "
        />
        <p
          v-if="hasStoredPassword"
          id="mt-password-hint"
          class="mt-1 text-xs text-gray-500 dark:text-gray-400"
        >
          Tersimpan. Kosongkan bila tidak diubah.
        </p>
        <p v-if="fieldErrors.password" id="mt-password-error" class="mt-1 text-xs text-red-600">
          {{ fieldErrors.password }}
        </p>
      </div>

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
