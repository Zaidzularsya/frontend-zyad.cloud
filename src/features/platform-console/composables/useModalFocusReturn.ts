import { nextTick, watch, type Ref } from 'vue'

/**
 * BaseModal tidak mengelola fokus. Composable ini menyimpan elemen pemicu saat modal
 * dibuka dan mengembalikan fokus ke sana saat ditutup. `initialFocus` (opsional) menerima
 * fokus saat modal dibuka, untuk modal yang dibuka tanpa interaksi pemicu.
 *
 * Panggil `skipNextRefocus()` sebelum menutup modal bila fokus akan diambil modal lain.
 */
export function useModalFocusReturn(isOpen: () => boolean, initialFocus?: Ref<HTMLElement | null>) {
  let opener: HTMLElement | null = null
  let refocusOnClose = true

  watch(
    isOpen,
    (open) => {
      if (open) {
        refocusOnClose = true
        opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
        if (initialFocus) void nextTick(() => initialFocus.value?.focus())
      } else {
        const target = refocusOnClose ? opener : null
        opener = null
        if (target) void nextTick(() => target.focus())
      }
    },
    { immediate: true },
  )

  function skipNextRefocus() {
    refocusOnClose = false
  }

  return { skipNextRefocus }
}
