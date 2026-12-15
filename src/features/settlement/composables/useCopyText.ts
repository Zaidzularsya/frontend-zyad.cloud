import { useToast } from '@/components/ui/toast'

/** Salin teks ke clipboard dengan umpan balik toast. Clipboard API tidak ada di konteks non-HTTPS. */
export function useCopyText() {
  const toast = useToast()
  return async function copy(text: string, label: string) {
    try {
      if (!navigator.clipboard) throw new Error('clipboard unavailable')
      await navigator.clipboard.writeText(text)
      toast.success(`${label} disalin.`)
    } catch {
      toast.error(`${label} gagal disalin. Salin manual: ${text}`)
    }
  }
}
