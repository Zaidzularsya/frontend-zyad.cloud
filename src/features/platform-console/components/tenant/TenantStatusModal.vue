<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query'
import { computed, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import { useToast } from '@/components/ui/toast'
import { tenantKeys, useTenantMutations } from '@/features/platform-console/api/tenants.queries'
import { useModalFocusReturn } from '@/features/platform-console/composables/useModalFocusReturn'
import { tenantApiErrorMessage } from '@/features/platform-console/tenant-format'

const props = defineProps<{
  open: boolean
  tenantId: string
  action: { target: 'suspended' | 'active'; label: 'Tangguhkan' | 'Aktifkan kembali' }
}>()
const emit = defineEmits<{ (e: 'close'): void }>()

const toast = useToast()
const client = useQueryClient()
const id = computed(() => props.tenantId)
const { changeStatus } = useTenantMutations(id)

const reason = ref('')
const error = ref('')
const banner = ref('')
const reasonField = ref<HTMLTextAreaElement | null>(null)
useModalFocusReturn(() => props.open, reasonField)

const isPending = computed(() => changeStatus.isPending.value)
const suspending = computed(() => props.action.target === 'suspended')

watch(
  () => props.open,
  (open) => {
    if (!open) return
    reason.value = ''
    error.value = ''
    banner.value = ''
  },
  { immediate: true },
)

function close() {
  if (!isPending.value) emit('close')
}

async function submit() {
  if (isPending.value) return
  banner.value = ''
  if (!reason.value.trim()) {
    error.value = 'Alasan wajib diisi'
    return
  }
  error.value = ''
  try {
    await changeStatus.mutateAsync({ status: props.action.target, reason: reason.value.trim() })
    toast.success('Status tenant diperbarui')
    emit('close')
  } catch (e) {
    banner.value = tenantApiErrorMessage(e)
    const res = (e as { response?: { status?: number; data?: { code?: string } } }).response
    if (res?.status === 409 && res.data?.code === 'ORGANIZATION_STATUS_STALE') {
      void client.invalidateQueries({ queryKey: tenantKeys.detail(props.tenantId) })
    }
  }
}
</script>

<template>
  <BaseModal
    :open="open"
    :title="suspending ? 'Tangguhkan tenant' : 'Aktifkan kembali tenant'"
    @close="close"
  >
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <p v-if="banner" role="alert" class="text-sm text-red-600 dark:text-red-400">{{ banner }}</p>
      <p class="text-sm text-gray-600 dark:text-gray-300">
        {{
          suspending
            ? 'Pengguna tenant tidak bisa masuk sampai diaktifkan kembali.'
            : 'Pengguna tenant bisa masuk lagi.'
        }}
      </p>
      <div>
        <label for="ts-reason" class="mb-1 block text-sm font-medium">Alasan</label>
        <textarea
          id="ts-reason"
          ref="reasonField"
          v-model="reason"
          rows="3"
          class="w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-gray-700 dark:bg-gray-950"
          :aria-invalid="!!error"
          :aria-describedby="error ? 'ts-reason-error' : undefined"
        />
        <p v-if="error" id="ts-reason-error" class="mt-1 text-xs text-red-600 dark:text-red-400">
          {{ error }}
        </p>
      </div>
      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <BaseButton variant="outline" :disabled="isPending" @click="close">Batal</BaseButton>
        <BaseButton
          type="submit"
          :variant="suspending ? 'danger' : 'primary'"
          :disabled="isPending"
        >
          {{ isPending ? 'Memproses…' : action.label }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
