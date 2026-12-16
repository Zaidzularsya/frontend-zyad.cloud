import { onBeforeUnmount, onMounted, ref } from 'vue'

// State dibagi lewat modul: tombol pemicu di header dan dialog palette memakai satu flag.
const open = ref(false)
let returnFocusTo: HTMLElement | null = null

export function useCommandPalette() {
  function show() {
    const active = document.activeElement
    returnFocusTo = active instanceof HTMLElement && active !== document.body ? active : null
    open.value = true
  }

  function hide() {
    open.value = false
    // Kembalikan fokus ke pemicu agar pengguna keyboard tidak kehilangan posisi.
    const target = returnFocusTo
    returnFocusTo = null
    if (target?.isConnected) target.focus()
  }

  return { open, show, hide }
}

// Pintasan Ctrl/Cmd+K; dipasang pemanggil hanya di mode platform.
export function useCommandPaletteShortcut() {
  const { open, show, hide } = useCommandPalette()

  function onKeydown(event: KeyboardEvent) {
    if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return
    event.preventDefault()
    if (open.value) hide()
    else show()
  }

  onMounted(() => document.addEventListener('keydown', onKeydown))
  onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))
}
