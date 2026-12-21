import { reactive, readonly } from 'vue'

export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel: string
  cancelLabel?: string
  tone?: 'danger' | 'default'
}

// Pertanyaan konfirmasi yang bisa ditunggu: `if (await ask({...}))`. Halaman merender satu <ConfirmDialog>.
export function useConfirm() {
  const state = reactive<ConfirmOptions & { open: boolean }>({
    open: false,
    title: '',
    message: '',
    confirmLabel: '',
  })
  let resolve: ((ok: boolean) => void) | undefined

  function answer(ok: boolean) {
    state.open = false
    resolve?.(ok)
    resolve = undefined
  }

  function ask(options: ConfirmOptions): Promise<boolean> {
    resolve?.(false)
    Object.assign(state, { cancelLabel: 'Batal', tone: 'default' }, options, { open: true })
    return new Promise((r) => (resolve = r))
  }

  return { dialog: readonly(state), ask, answer }
}
