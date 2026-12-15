import { afterEach, describe, expect, it } from 'vitest'

import { readFirstTouch } from './first-touch'

// Fixture ini sama dengan yang di-assert backend (TestEncodeFixture).
const GO_FIXTURE =
  'eyJjb2RlIjoiQlVESTQyIiwiY2hhbm5lbCI6IndhIiwicG9zdF9pZCI6IjBiMWU3ZjBlLTNhNTMtNGE1My05ZDVlLTBkM2MyYzFhOWYxMSIsImZpcnN0X3NlZW5fYXQiOiIyMDI2LTEyLTAzVDA3OjA1OjA5WiJ9'

function setCookie(value: string) {
  document.cookie = `zy_ref=${value}; path=/`
}

afterEach(() => {
  document.cookie = 'zy_ref=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'
})

describe('readFirstTouch', () => {
  it('decodes the cookie produced by the Go backend', () => {
    setCookie(GO_FIXTURE)
    expect(readFirstTouch()).toEqual({
      code: 'BUDI42',
      channel: 'wa',
      post_id: '0b1e7f0e-3a53-4a53-9d5e-0d3c2c1a9f11',
      first_seen_at: '2026-12-03T07:05:09Z',
    })
  })

  it('returns null when the cookie is absent', () => {
    expect(readFirstTouch()).toBeNull()
  })

  it('returns null for a malformed cookie', () => {
    setCookie('%%%not-base64%%%')
    expect(readFirstTouch()).toBeNull()
    setCookie('bm90LWpzb24') // "not-json"
    expect(readFirstTouch()).toBeNull()
  })

  it('returns null when required fields are missing', () => {
    setCookie(btoa('{"channel":"wa"}').replace(/=+$/, ''))
    expect(readFirstTouch()).toBeNull()
  })
})
