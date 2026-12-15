import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import PayoutAccountFormModal from '@/features/settlement/components/PayoutAccountFormModal.vue'

const banks = [
  { code: 'BCA', name: 'Bank BCA' },
  { code: 'BNI', name: 'Bank BNI' },
]

function mountModal(props: Record<string, unknown> = {}) {
  return mount(PayoutAccountFormModal, {
    props: { open: true, banks, ...props },
    attachTo: document.body,
  })
}

async function fill(bank: string, number: string, name: string) {
  if (bank) {
    ;(document.querySelector('button[name=bank_code]') as HTMLButtonElement).click()
    await new Promise((r) => setTimeout(r))
    ;(document.querySelector(`[role=option][data-code=${bank}]`) as HTMLElement).click()
  }
  const num = document.querySelector('#account_number') as HTMLInputElement
  num.value = number
  num.dispatchEvent(new Event('input'))
  const holder = document.querySelector('#account_holder_name') as HTMLInputElement
  holder.value = name
  holder.dispatchEvent(new Event('input'))
  document.querySelector('form')!.dispatchEvent(new Event('submit'))
  await new Promise((r) => setTimeout(r))
}

describe('PayoutAccountFormModal', () => {
  it('normalizes spaces and dashes in the account number', async () => {
    const w = mountModal()
    await fill('BCA', '123 456-7890', 'Budi Santoso')
    expect(w.emitted('submit')?.[0]?.[0]).toEqual({
      bank_code: 'BCA',
      account_number: '1234567890',
      account_holder_name: 'Budi Santoso',
    })
    w.unmount()
  })

  it('rejects numbers shorter than 5 or longer than 34 digits', async () => {
    const w = mountModal()
    await fill('BCA', '1234', 'Budi Santoso')
    expect(document.body.textContent).toContain('minimal 5 digit')
    await fill('BCA', '1'.repeat(35), 'Budi Santoso')
    expect(document.body.textContent).toContain('maksimal 34 digit')
    expect(w.emitted('submit')).toBeUndefined()
    w.unmount()
  })

  it('requires a bank and a note when requireNote is set', async () => {
    const w = mountModal({ requireNote: true })
    await fill('', '12345678', 'Budi Santoso')
    expect(document.body.textContent).toContain('Bank wajib dipilih')
    expect(document.body.textContent).toContain('Catatan wajib diisi')
    expect(w.emitted('submit')).toBeUndefined()
    w.unmount()
  })

  it('opens a listbox with bank logos and selects with the keyboard', async () => {
    const w = mountModal()
    const trigger = document.querySelector('button[name=bank_code]') as HTMLButtonElement
    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox')
    trigger.click()
    await new Promise((r) => setTimeout(r))
    const list = document.querySelector('[role=listbox]') as HTMLElement
    expect(list).toBeTruthy()
    expect(list.querySelectorAll('[role=option]')).toHaveLength(2)
    expect(list.querySelector('[data-bank-logo]')).toBeTruthy()

    const search = document.querySelector('input[aria-label="Cari bank"]') as HTMLInputElement
    search.value = 'bni'
    search.dispatchEvent(new Event('input'))
    await new Promise((r) => setTimeout(r))
    expect(list.querySelectorAll('[role=option]')).toHaveLength(1)

    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await new Promise((r) => setTimeout(r))
    expect(trigger.textContent).toContain('Bank BNI')
    expect(document.querySelector('[role=listbox]')).toBeNull()
    w.unmount()
  })

  it('returns focus to the trigger after picking, and Esc closes only the listbox', async () => {
    const w = mountModal()
    const trigger = document.querySelector('button[name=bank_code]') as HTMLButtonElement
    trigger.click()
    await new Promise((r) => setTimeout(r))
    ;(document.querySelector('[role=option][data-code=BCA]') as HTMLElement).click()
    await new Promise((r) => setTimeout(r))
    expect(document.activeElement).toBe(trigger)
    expect(trigger.getAttribute('aria-labelledby')).toBe('bank-label bank-value')

    trigger.click()
    await new Promise((r) => setTimeout(r))
    const search = document.querySelector('input[aria-label="Cari bank"]') as HTMLInputElement
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await new Promise((r) => setTimeout(r))
    expect(document.querySelector('[role=listbox]')).toBeNull()
    expect(w.emitted('close')).toBeUndefined()
    expect(document.querySelector('form')).toBeTruthy()
    expect(document.activeElement).toBe(trigger)
    // Logo di opsi dekoratif.
    trigger.click()
    await new Promise((r) => setTimeout(r))
    expect(document.querySelector('[role=option] img')?.getAttribute('alt') ?? '').toBe('')
    w.unmount()
  })
})
