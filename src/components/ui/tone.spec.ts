import { describe, expect, it } from 'vitest'
import { toneClasses, usageTone } from './tone'

describe('usageTone', () => {
  it('maps percent and limit to a tone', () => {
    expect(usageTone(50, false)).toBe('brand')
    expect(usageTone(80, false)).toBe('warning')
    expect(usageTone(99, false)).toBe('warning')
    expect(usageTone(100, false)).toBe('danger')
    expect(usageTone(10, true)).toBe('danger')
    expect(usageTone(undefined, false, true)).toBe('unlimited')
    expect(usageTone(undefined, false, false)).toBe('brand')
    expect(usageTone(undefined, false)).toBe('brand')
  })
})

describe('toneClasses', () => {
  it('uses emerald for success', () => {
    expect(toneClasses('success').badge).toContain('emerald')
  })
})
