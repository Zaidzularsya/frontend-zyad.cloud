import { describe, expect, it } from 'vitest'

import { deviceKind } from '@/features/profile/utils/device'

describe('deviceKind', () => {
  it('classifies user agents', () => {
    expect(deviceKind('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toBe('mobile')
    expect(deviceKind('Mozilla/5.0 (Linux; Android 14)')).toBe('mobile')
    expect(deviceKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('desktop')
    expect(deviceKind('')).toBe('unknown')
  })
})
