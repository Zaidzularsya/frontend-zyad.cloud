<script setup lang="ts">
import { ref, watch } from 'vue'

import TextField from '@/components/form/TextField.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import { useToast } from '@/components/ui/toast'
import { useChangePasswordMutation } from '@/features/profile/api/profile.queries'
import { apiErrorBody } from '@/features/profile/utils/errors'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const toast = useToast()
const mutation = useChangePasswordMutation()
const currentPassword = ref('')
const newPassword = ref('')
const confirmation = ref('')
const logoutOthers = ref(true)
const error = ref('')

watch(
  () => props.open,
  (open) => {
    if (open) {
      currentPassword.value = ''
      newPassword.value = ''
      confirmation.value = ''
      logoutOthers.value = true
      error.value = ''
    }
  },
)

async function submit() {
  error.value = ''
  if (!currentPassword.value) {
    error.value = 'Password saat ini wajib diisi.'
    return
  }
  if (newPassword.value.length < 8) {
    error.value = 'Password baru minimal 8 karakter.'
    return
  }
  if (newPassword.value !== confirmation.value) {
    error.value = 'Konfirmasi password tidak cocok.'
    return
  }
  try {
    await mutation.mutateAsync({
      currentPassword: currentPassword.value,
      newPassword: newPassword.value,
      newPasswordConfirmation: confirmation.value,
      logoutOtherDevices: logoutOthers.value,
    })
    toast.success('Password berhasil diganti.')
    emit('close')
  } catch (e) {
    const body = apiErrorBody(e)
    if (body?.code === 'AUTH_PASSWORD_POLICY_FAILED') {
      error.value = body.message || 'Password baru belum memenuhi kebijakan password.'
    } else if (body?.code === 'AUTH_PASSWORD_CONFIRMATION_MISMATCH') {
      error.value = 'Konfirmasi password tidak cocok.'
    } else if (
      body?.code === 'AUTH_INVALID_CREDENTIALS' ||
      body?.code === 'AUTH_CURRENT_PASSWORD_INVALID'
    ) {
      error.value = 'Password saat ini salah.'
    } else error.value = body?.message || 'Gagal mengganti password.'
  }
}
</script>

<template>
  <BaseModal :open="open" title="Ganti password" @close="emit('close')">
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <TextField
        v-model="currentPassword"
        name="current_password"
        label="Password saat ini"
        type="password"
        autocomplete="current-password"
      />
      <TextField
        v-model="newPassword"
        name="new_password"
        label="Password baru"
        type="password"
        autocomplete="new-password"
      />
      <TextField
        v-model="confirmation"
        name="new_password_confirmation"
        label="Konfirmasi password baru"
        type="password"
        autocomplete="new-password"
      />
      <label class="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
        <input v-model="logoutOthers" type="checkbox" class="size-4 rounded accent-brand-500" />
        Keluar dari perangkat lain
      </label>
      <p v-if="error" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>
      <div class="flex justify-end gap-2">
        <BaseButton variant="outline" type="button" @click="emit('close')">Batal</BaseButton>
        <BaseButton type="submit" :disabled="mutation.isPending.value">Simpan</BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
