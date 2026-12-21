<script setup lang="ts">
import { CheckCircle2, CircleAlert, X } from 'lucide-vue-next'

import { useToast } from '@/components/ui/toast'

const { toasts, dismiss } = useToast()
</script>

<template>
  <Teleport to="body">
    <div
      class="pointer-events-none fixed inset-x-4 bottom-20 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6"
      role="status"
      aria-live="polite"
    >
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-800 shadow-lg dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
      >
        <CheckCircle2
          v-if="toast.tone === 'success'"
          class="size-4 shrink-0 text-teal-600 dark:text-teal-400"
          aria-hidden="true"
        />
        <CircleAlert
          v-else
          class="size-4 shrink-0 text-red-600 dark:text-red-400"
          aria-hidden="true"
        />
        <p class="flex-1">{{ toast.message }}</p>
        <button
          v-if="toast.action"
          type="button"
          class="-my-2 inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 font-semibold text-brand-500 underline underline-offset-2 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-brand-300 dark:hover:text-brand-200"
          @click="
            () => {
              dismiss(toast.id)
              toast.action?.run()
            }
          "
        >
          {{ toast.action.label }}
        </button>
        <button
          type="button"
          class="-my-2 -mr-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:text-gray-800 focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-gray-400 dark:hover:text-gray-100"
          aria-label="Tutup notifikasi"
          @click="dismiss(toast.id)"
        >
          <X class="size-4" />
        </button>
      </div>
    </div>
  </Teleport>
</template>
