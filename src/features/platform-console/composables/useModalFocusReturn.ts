import { nextTick, watch, type Ref } from 'vue'

/**
 * BaseModal tidak mengelola fokus. Composable ini menyimpan elemen pemicu saat modal
 * dibuka dan mengembalikan fokus ke sana saat ditutup. `initialFocus` (opsional) menerima
 * fokus saat modal dibuka, untuk modal yang dibuka tanpa interaksi pemicu.
 *
 * Panggil `skipNextRefocus()` sebelum menutup modal bila fokus akan diambil modal lain.
 */
// Pembuka modal yang ditutup lewat skipNextRefocus() (serah-terima ke modal lain). Modal berikutnya
// yang dibuka dari dalam dialog itu mewarisinya, supaya fokus akhirnya kembali ke pemicu asli.
let handoffOpener: HTMLElement | null = null

export function useModalFocusReturn(isOpen: () => boolean, initialFocus?: Ref<HTMLElement | null>) {
  let opener: HTMLElement | null = null
  let refocusOnClose = true

  watch(
    isOpen,
    (open) => {
      if (open) {
        refocusOnClose = true
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null
        const insideDialog = !!active?.closest('[role="dialog"]') || active === document.body
        opener = insideDialog && handoffOpener?.isConnected ? handoffOpener : active
        handoffOpener = null
        if (initialFocus) void nextTick(() => initialFocus.value?.focus())
      } else {
        const target = refocusOnClose ? opener : null
        if (!refocusOnClose && opener) {
          const handed = opener
          handoffOpener = handed
          // Hanya berlaku untuk serah-terima langsung; jangan bocor ke modal yang dibuka belakangan.
          setTimeout(() => {
            if (handoffOpener === handed) handoffOpener = null
          }, 0)
        }
        opener = null
        if (target?.isConnected) void nextTick(() => target.focus())
      }
    },
    { immediate: true },
  )

  function skipNextRefocus() {
    refocusOnClose = false
  }

  return { skipNextRefocus }
}
