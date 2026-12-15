<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import { useToast } from '@/components/ui/toast'
import {
  useSetSocialSettingsMutation,
  useSocialSettingsQuery,
} from '@/features/social-moderation/api/moderation.queries'
import { moderationErrorMessage } from '@/features/social-moderation/utils'
import { formatDate } from '@/lib/utils'

// Same upper bound as the API (one year).
const MAX_MINUTES = 525_600

const settings = useSocialSettingsQuery()
const mutation = useSetSocialSettingsMutation()
const toast = useToast()

const minutes = ref<number | string>('')
const errorMessage = ref('')

watch(
  () => settings.data.value?.post_edit_window_minutes,
  (value) => {
    if (value !== undefined) minutes.value = value
  },
  { immediate: true },
)

const parsed = computed<number | null>(() => {
  const raw = minutes.value
  if (raw === '' || raw === null) return null
  const n = Number(raw)
  return Number.isInteger(n) && n >= 0 && n <= MAX_MINUTES ? n : null
})
const canSave = computed(
  () =>
    parsed.value !== null &&
    parsed.value !== settings.data.value?.post_edit_window_minutes &&
    !mutation.isPending.value,
)

const current = computed(() => settings.data.value?.post_edit_window_minutes ?? null)

async function save() {
  if (!canSave.value || parsed.value === null) return
  errorMessage.value = ''
  try {
    await mutation.mutateAsync(parsed.value)
    toast.success('Batas waktu edit tersimpan.')
  } catch (error) {
    errorMessage.value = moderationErrorMessage(error, 'Gagal menyimpan batas waktu edit.')
  }
}
</script>

<template>
  <BaseCard>
    <form class="space-y-3" @submit.prevent="save">
      <div>
        <h2 class="font-semibold text-gray-900 dark:text-gray-100">Batas waktu edit postingan</h2>
        <p class="mt-1 text-sm text-gray-600 dark:text-gray-300">
          Berapa lama setelah terbit penulis masih boleh mengubah postingannya. Isi 0 agar tanpa
          batas. Perubahan berlaku dalam 30 detik dan tercatat di log audit.
        </p>
      </div>

      <p v-if="settings.isLoading.value" class="text-sm text-gray-500">Memuat pengaturan...</p>
      <p v-else-if="settings.isError.value" class="text-sm text-red-600">
        Pengaturan gagal dimuat.
      </p>
      <p
        v-else-if="current !== null"
        data-test="edit-window-status"
        class="text-sm text-gray-700 dark:text-gray-200"
      >
        Saat ini:
        <span class="font-medium">{{ current === 0 ? 'Tanpa batas' : `${current} menit` }}</span>
        <span v-if="settings.data.value?.updated_at" class="text-gray-500">
          · diubah {{ formatDate(settings.data.value.updated_at) }}
        </span>
      </p>

      <label class="block text-sm font-medium text-gray-700 dark:text-gray-200">
        Batas waktu (menit)
        <input
          v-model="minutes"
          data-test="edit-window"
          type="number"
          min="0"
          :max="MAX_MINUTES"
          step="1"
          class="mt-1 w-full max-w-xs rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
        />
        <span
          v-if="minutes !== '' && parsed === null"
          class="mt-0.5 block text-xs font-normal text-red-600"
        >
          Isi bilangan bulat 0 sampai {{ MAX_MINUTES }}.
        </span>
      </label>

      <p v-if="errorMessage" role="alert" class="text-sm text-red-600">{{ errorMessage }}</p>

      <BaseButton type="submit" data-test="save-edit-window" :disabled="!canSave">
        {{ mutation.isPending.value ? 'Menyimpan...' : 'Simpan' }}
      </BaseButton>
    </form>
  </BaseCard>
</template>
