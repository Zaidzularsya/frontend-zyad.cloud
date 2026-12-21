import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useToast } from '@/components/ui/toast'

describe('useToast', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('shows a toast and removes it after 4 seconds', () => {
    const toast = useToast()
    toast.success('Tersimpan')
    expect(toast.toasts.value.at(-1)).toMatchObject({ tone: 'success', message: 'Tersimpan' })

    const id = toast.toasts.value.at(-1)!.id
    vi.advanceTimersByTime(4000)
    expect(toast.toasts.value.some((item) => item.id === id)).toBe(false)
  })

  it('stays 8 seconds when it offers an action', () => {
    const toast = useToast()
    const run = vi.fn()
    toast.success('Dihapus', { label: 'Urungkan', run })
    const shown = toast.toasts.value.at(-1)!
    expect(shown.action?.label).toBe('Urungkan')
    vi.advanceTimersByTime(7999)
    expect(toast.toasts.value.some((item) => item.id === shown.id)).toBe(true)
    vi.advanceTimersByTime(1)
    expect(toast.toasts.value.some((item) => item.id === shown.id)).toBe(false)
  })

  it('can be dismissed early', () => {
    const toast = useToast()
    toast.error('Gagal')
    const id = toast.toasts.value.at(-1)!.id
    toast.dismiss(id)
    expect(toast.toasts.value.some((item) => item.id === id)).toBe(false)
  })
})
