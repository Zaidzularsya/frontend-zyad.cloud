<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import TextField from '@/components/form/TextField.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { authApi } from '@/features/auth/api/auth.api'
import { apiErrorBody } from '@/features/profile/utils/errors'
import { useAuthStore } from '@/stores/auth.store'

const route = useRoute()
const auth = useAuthStore()
const token = typeof route.query.token === 'string' ? route.query.token : ''

type State = 'checking' | 'invalid' | 'form' | 'done'
const state = ref<State>(token ? 'checking' : 'invalid')
const password = ref('')
const confirmation = ref('')
const error = ref('')
const submitting = ref(false)

onMounted(async () => {
  if (!token) return
  try {
    await authApi.validateResetToken(token)
    state.value = 'form'
  } catch {
    state.value = 'invalid'
  }
})

async function submit() {
  error.value = ''
  if (password.value.length < 8) {
    error.value = 'Password minimal 8 karakter.'
    return
  }
  if (password.value !== confirmation.value) {
    error.value = 'Konfirmasi password tidak cocok.'
    return
  }
  submitting.value = true
  try {
    await authApi.resetPassword(token, password.value, confirmation.value)
    // BE mencabut semua sesi user; buang sesi lokal supaya "Ke halaman login" tidak memantul 401.
    auth.clearSession()
    state.value = 'done'
  } catch (e) {
    const body = apiErrorBody(e)
    if (body?.code === 'AUTH_RESET_TOKEN_INVALID') state.value = 'invalid'
    else if (body?.code === 'AUTH_PASSWORD_CONFIRMATION_MISMATCH')
      error.value = 'Konfirmasi password tidak cocok.'
    else error.value = body?.message || 'Gagal mengatur password.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="w-full max-w-md">
    <h1 class="text-3xl font-bold">Atur password</h1>

    <p v-if="state === 'checking'" class="mt-4 text-sm text-gray-500">Memeriksa link...</p>

    <div v-else-if="state === 'invalid'" class="mt-4 space-y-4">
      <p class="rounded-lg bg-red-50 p-3 text-sm text-red-700">
        Link tidak valid atau sudah kedaluwarsa. Minta link baru dari halaman Keamanan atau "Lupa
        password".
      </p>
      <RouterLink :to="{ name: 'login' }" class="text-sm font-medium text-brand-600">
        Ke halaman login
      </RouterLink>
    </div>

    <div v-else-if="state === 'done'" class="mt-4 space-y-4">
      <p class="rounded-lg bg-green-50 p-3 text-sm text-green-700">
        Password berhasil diatur. Silakan masuk dengan password baru.
      </p>
      <RouterLink :to="{ name: 'login' }" class="text-sm font-medium text-brand-600">
        Ke halaman login
      </RouterLink>
    </div>

    <form v-else class="mt-6 space-y-5" novalidate @submit.prevent="submit">
      <TextField
        v-model="password"
        name="password"
        label="Password baru"
        type="password"
        autocomplete="new-password"
      />
      <TextField
        v-model="confirmation"
        name="password_confirmation"
        label="Konfirmasi password"
        type="password"
        autocomplete="new-password"
      />
      <p v-if="error" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ error }}</p>
      <BaseButton type="submit" class="w-full" :disabled="submitting">Simpan password</BaseButton>
    </form>
  </div>
</template>
