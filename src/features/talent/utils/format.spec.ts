import { describe, expect, it } from 'vitest'

import { RATE_UNIT_OPTIONS } from '../constants'
import { formatExpectedRate, formatRupiah, whatsappUrl } from './format'

describe('talent format utilities', () => {
  it('formats Rupiah amounts cleanly', () => {
    expect(formatRupiah(2500000)).toBe('Rp2.500.000')
    expect(formatRupiah(0)).toBe('Rp0')
  })

  it('formats expected freelance rate with supported units only', () => {
    expect(RATE_UNIT_OPTIONS.map((o) => o.value)).toEqual(['per_project', 'per_week', 'per_month'])
    expect(formatExpectedRate(3500000, 'per_project')).toBe('Rp3.500.000 / per proyek')
    expect(formatExpectedRate(1250000, 'per_week')).toBe('Rp1.250.000 / per minggu')
    expect(formatExpectedRate(5000000, 'per_month')).toBe('Rp5.000.000 / per bulan')
  })

  it('normalizes Indonesian WhatsApp numbers into wa.me links', () => {
    expect(whatsappUrl('0812-3456-7890')).toBe('https://wa.me/6281234567890')
    expect(whatsappUrl('+62 812 3456 7890')).toBe('https://wa.me/6281234567890')
    expect(whatsappUrl('')).toBe('')
  })
})
