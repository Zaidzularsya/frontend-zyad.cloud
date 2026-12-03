<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import {
  useSetUserQuotaMutation,
  useUserQuotaQuery,
} from '@/features/social-moderation/api/moderation.queries'
import { moderationErrorMessage } from '@/features/social-moderation/utils'
import { formatBytes } from '@/features/storage/utils/formatBytes'

const props = defineProps<{ userId: string | null }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved'): void }>()

const MIB = 1024 * 1024
const MAX_BYTES = 1024 ** 4

const quota = useUserQuotaQuery(() => props.userId)
const mutation = useSetUserQuotaMutation()

const limitMb = ref<number | string | null>(null)
const initialMb = ref<number | null>(null)
const reason = ref('')
const errorMessage = ref('')

watch(
  () => quota.data.value,
  (value) => {
    initialMb.value = value?.quota_bytes != null ? Math.round(value.quota_bytes / MIB) : null
    limitMb.value = initialMb.value
  },
  { immediate: true },
)
watch(
  () => props.userId,
  () => {
    reason.value = ''
    errorMessage.value = ''
  },
)

// Empty/NaN means "reset to default" (null), never 0. An untouched field keeps the exact stored
// bytes instead of the value rounded to MB.
const quotaBytes = computed<number | null>(() => {
  const raw = limitMb.value
  if (raw === null || raw === '' || Number.isNaN(Number(raw))) return null
  const mb = Number(raw)
  if (mb === initialMb.value) return quota.data.value?.quota_bytes ?? Math.round(mb * MIB)
  return Math.round(mb * MIB)
})
const outOfRange = computed(
  () => quotaBytes.value !== null && (quotaBytes.value < 0 || quotaBytes.value > MAX_BYTES),
)
const canSave = computed(
  () => reason.value.trim().length > 0 && !outOfRange.value && !mutation.isPending.value,
)

async function save() {
  if (!props.userId || !canSave.value) return
  errorMessage.value = ''
  try {
    await mutation.mutateAsync({
      userId: props.userId,
      quotaBytes: quotaBytes.value,
      reason: reason.value.trim(),
    })
    emit('saved')
  } catch (error) {
    errorMessage.value = moderationErrorMessage(error, 'Gagal menyimpan kuota.')
  }
}
</script>

<template>
  <BaseModal :open="Boolean(userId)" title="Kuota foto pengguna" @close="emit('close')">
    <form class="space-y-4" @submit.prevent="save">
      <p v-if="quota.isLoading.value" class="text-sm text-gray-500">Memuat kuota...</p>
      <dl v-else-if="quota.data.value" class="grid grid-cols-2 gap-2 text-sm">
        <dt class="text-gray-500">Terpakai</dt>
        <dd>{{ formatBytes(quota.data.value.used_bytes) }}</dd>
        <dt class="text-gray-500">Kuota bawaan</dt>
        <dd>{{ formatBytes(quota.data.value.default_bytes) }}</dd>
        <dt class="text-gray-500">Kuota khusus</dt>
        <dd>
          {{
            quota.data.value.quota_bytes === null
              ? 'Belum diatur'
              : formatBytes(quota.data.value.quota_bytes)
          }}
        </dd>
      </dl>

      <label class="block text-sm font-medium text-gray-700 dark:text-gray-200">
        Kuota khusus (MB)
        <input
          v-model.number="limitMb"
          data-test="quota-mb"
          type="number"
          min="0"
          step="1"
          class="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
        />
        <span class="mt-0.5 block text-xs font-normal text-gray-500">
          Kosongkan untuk kembali ke kuota bawaan. Maksimum 1 TiB.
        </span>
        <span v-if="outOfRange" class="block text-xs font-normal text-red-600">
          Kuota harus antara 0 dan 1 TiB.
        </span>
      </label>

      <label class="block text-sm font-medium text-gray-700 dark:text-gray-200">
        Alasan (wajib)
        <textarea
          v-model="reason"
          data-test="quota-reason"
          rows="2"
          maxlength="500"
          class="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900"
        ></textarea>
      </label>

      <p v-if="errorMessage" role="alert" class="text-sm text-red-600">{{ errorMessage }}</p>

      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <BaseButton variant="outline" @click="emit('close')">Batal</BaseButton>
        <BaseButton type="submit" :disabled="!canSave">
          {{ mutation.isPending.value ? 'Menyimpan...' : 'Simpan kuota' }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
