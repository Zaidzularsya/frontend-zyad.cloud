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
  const select = document.querySelector('select[name=bank_code]') as HTMLSelectElement
  select.value = bank
  select.dispatchEvent(new Event('change'))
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
})
