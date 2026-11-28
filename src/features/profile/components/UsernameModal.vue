<script setup lang="ts">
import { ref, watch } from 'vue'

import TextField from '@/components/form/TextField.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import { useToast } from '@/components/ui/toast'
import { useChangeUsernameMutation } from '@/features/profile/api/profile.queries'
import { apiErrorBody, formatDate } from '@/features/profile/utils/errors'

const props = defineProps<{ open: boolean; current: string }>()
const emit = defineEmits<{ close: [] }>()

const toast = useToast()
const mutation = useChangeUsernameMutation()
const username = ref('')
const error = ref('')

watch(
  () => props.open,
  (open) => {
    if (open) {
      username.value = props.current
      error.value = ''
    }
  },
)

const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/

function validate(value: string): string {
  if (!USERNAME_PATTERN.test(value) || value.includes('..') || /^\d+$/.test(value)) {
    return 'Username 3-30 karakter: huruf kecil, angka, titik, garis bawah, atau strip; tidak boleh hanya angka.'
  }
  return ''
}

async function submit() {
  const value = username.value.trim().toLowerCase()
  error.value = validate(value)
  if (error.value) return
  try {
    await mutation.mutateAsync(value)
    toast.success('Username berhasil diubah.')
    emit('close')
  } catch (e) {
    const body = apiErrorBody(e)
    if (body?.code === 'USER_USERNAME_ALREADY_EXISTS') error.value = 'Username sudah dipakai.'
    else if (body?.code === 'USERNAME_RESERVED') error.value = 'Username ini tidak tersedia.'
    else if (body?.code === 'USERNAME_INVALID') error.value = 'Format username tidak valid.'
    else if (body?.code === 'USERNAME_CHANGE_COOLDOWN') {
      const at = body.data?.available_at
      error.value = at
        ? `Username baru bisa diubah lagi pada ${formatDate(at)}.`
        : 'Username belum bisa diubah lagi.'
    } else error.value = 'Gagal mengubah username.'
  }
}
</script>

<template>
  <BaseModal :open="open" title="Ubah username" @close="emit('close')">
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <p class="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Username dipakai untuk login.</p>
      <TextField v-model="username" name="username" label="Username baru" :error="error" />
      <p class="text-xs text-gray-500">Username hanya bisa diubah satu kali setiap 30 hari.</p>
      <div class="flex justify-end gap-2">
        <BaseButton variant="outline" type="button" @click="emit('close')">Batal</BaseButton>
        <BaseButton type="submit" :disabled="mutation.isPending.value">Simpan</BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
