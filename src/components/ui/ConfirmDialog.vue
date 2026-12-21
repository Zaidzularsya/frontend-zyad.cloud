<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'

import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'

// Replaces window.confirm(): same look as the rest of the app, closable with
// Escape (via BaseModal), and able to show a pending state while the action
// runs.
const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    message: string
    confirmLabel: string
    cancelLabel?: string
    tone?: 'danger' | 'default'
    loading?: boolean
  }>(),
  { cancelLabel: 'Batal', tone: 'default', loading: false },
)

defineEmits<{
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()

// Fokus masuk ke tombol batal saat dibuka dan kembali ke tombol pemicunya saat ditutup.
const cancelButton = ref<InstanceType<typeof BaseButton> | null>(null)
let opener: HTMLElement | null = null
watch(
  () => props.open,
  async (open) => {
    if (open) {
      opener = document.activeElement as HTMLElement | null
      await nextTick()
      ;(cancelButton.value?.$el as HTMLElement | undefined)?.focus()
    } else if (opener?.isConnected) {
      opener.focus()
    }
  },
  { immediate: true },
)
</script>

<template>
  <BaseModal :open="open" :title="title" @close="$emit('cancel')">
    <p class="text-sm text-gray-600 dark:text-gray-300">{{ message }}</p>
    <slot></slot>
    <div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <BaseButton ref="cancelButton" variant="outline" :disabled="loading" @click="$emit('cancel')">
        {{ cancelLabel }}
      </BaseButton>
      <BaseButton
        :variant="tone === 'danger' ? 'danger' : 'primary'"
        :disabled="loading"
        @click="$emit('confirm')"
      >
        {{ loading ? 'Memproses...' : confirmLabel }}
      </BaseButton>
    </div>
  </BaseModal>
</template>
