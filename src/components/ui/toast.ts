import { readonly, ref } from 'vue'

export type ToastTone = 'success' | 'error'

export interface ToastAction {
  label: string
  run: () => void
}

export interface Toast {
  id: number
  tone: ToastTone
  message: string
  action?: ToastAction
}

const TOAST_DURATION_MS = 4000
// Lebih lama bila ada tombol, supaya sempat dibaca dan ditekan.
const TOAST_ACTION_DURATION_MS = 8000

// Module-level so any component can push a toast and the single <ToastHost>
// in App.vue renders it. Replaces ad-hoc alert() calls.
const toasts = ref<Toast[]>([])
let nextId = 1

function dismiss(id: number) {
  toasts.value = toasts.value.filter((toast) => toast.id !== id)
}

function push(tone: ToastTone, message: string, action?: ToastAction) {
  const id = nextId++
  toasts.value = [...toasts.value, { id, tone, message, action }]
  setTimeout(() => dismiss(id), action ? TOAST_ACTION_DURATION_MS : TOAST_DURATION_MS)
}

export function useToast() {
  return {
    toasts: readonly(toasts),
    success: (message: string, action?: ToastAction) => push('success', message, action),
    error: (message: string) => push('error', message),
    dismiss,
  }
}
