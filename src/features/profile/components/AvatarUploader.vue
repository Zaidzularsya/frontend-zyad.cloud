<script setup lang="ts">
import { computed, ref } from 'vue'
import { Camera } from 'lucide-vue-next'

import BaseButton from '@/components/ui/BaseButton.vue'
import { useToast } from '@/components/ui/toast'
import {
  useRemoveAvatarMutation,
  useUploadAvatarMutation,
} from '@/features/profile/api/profile.queries'
import { validateAvatarFile } from '@/features/profile/schemas/profile.schema'

const props = withDefaults(
  defineProps<{ avatarUrl: string; name: string; variant?: 'default' | 'overlay' }>(),
  { variant: 'default' },
)

const toast = useToast()
const uploadMutation = useUploadAvatarMutation()
const removeMutation = useRemoveAvatarMutation()
const error = ref('')
const input = ref<HTMLInputElement | null>(null)

const initial = computed(() => props.name.charAt(0).toUpperCase() || 'U')
const busy = computed(() => uploadMutation.isPending.value || removeMutation.isPending.value)

async function onFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  error.value = validateAvatarFile(file) ?? ''
  if (error.value) {
    target.value = ''
    return
  }
  try {
    await uploadMutation.mutateAsync(file)
    toast.success('Foto profil diperbarui.')
  } catch {
    toast.error('Gagal mengunggah foto profil.')
  } finally {
    target.value = ''
  }
}

async function onRemove() {
  error.value = ''
  try {
    await removeMutation.mutateAsync(undefined)
    toast.success('Foto profil dihapus.')
  } catch {
    toast.error('Gagal menghapus foto profil.')
  }
}
</script>

<template>
  <div v-if="variant === 'overlay'" class="space-y-1.5">
    <div class="relative size-20">
      <img
        v-if="avatarUrl"
        :src="avatarUrl"
        :alt="`Foto profil ${name}`"
        class="size-20 rounded-2xl object-cover ring-4 ring-white dark:ring-gray-900"
      />
      <div
        v-else
        class="grid size-20 place-items-center rounded-2xl bg-brand-100 text-2xl font-bold text-brand-700 ring-4 ring-white dark:bg-brand-950 dark:text-brand-100 dark:ring-gray-900"
      >
        {{ initial }}
      </div>
      <button
        type="button"
        aria-label="Ganti foto"
        title="Ganti foto"
        :disabled="busy"
        class="absolute -right-1.5 -bottom-1.5 grid size-8 place-items-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800"
        @click="input?.click()"
      >
        <Camera class="size-4" aria-hidden="true" />
      </button>
    </div>
    <button
      v-if="avatarUrl"
      type="button"
      :disabled="busy"
      class="block w-full text-center text-xs font-medium text-gray-500 transition-colors hover:text-red-600 focus-visible:outline-2 focus-visible:outline-brand-500 disabled:opacity-60 dark:text-gray-400 dark:hover:text-red-400"
      @click="onRemove"
    >
      Hapus foto
    </button>
    <p v-if="error" class="max-w-48 text-xs text-red-600">{{ error }}</p>
    <input
      ref="input"
      type="file"
      class="hidden"
      accept="image/jpeg,image/png,image/webp"
      @change="onFileChange"
    />
  </div>
  <div v-else class="flex items-center gap-4">
    <img
      v-if="avatarUrl"
      :src="avatarUrl"
      :alt="`Foto profil ${name}`"
      class="size-20 rounded-3xl object-cover"
    />
    <div
      v-else
      class="grid size-20 place-items-center rounded-3xl bg-brand-100 text-2xl font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-100"
    >
      {{ initial }}
    </div>
    <div class="space-y-2">
      <div class="flex flex-wrap gap-2">
        <BaseButton type="button" variant="secondary" :disabled="busy" @click="input?.click()">
          {{ uploadMutation.isPending.value ? 'Mengunggah...' : 'Ganti foto' }}
        </BaseButton>
        <BaseButton
          v-if="avatarUrl"
          type="button"
          variant="secondary"
          :disabled="busy"
          @click="onRemove"
        >
          Hapus foto
        </BaseButton>
      </div>
      <p class="text-xs text-gray-500">JPEG, PNG, atau WebP. Maksimal 2 MB.</p>
      <p v-if="error" class="text-xs text-red-600">{{ error }}</p>
      <input
        ref="input"
        type="file"
        class="hidden"
        accept="image/jpeg,image/png,image/webp"
        @change="onFileChange"
      />
    </div>
  </div>
</template>
