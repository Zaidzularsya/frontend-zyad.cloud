import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSafeDownloadUrl } from './downloadUrl'

describe('isSafeDownloadUrl', () => {
  afterEach(() => vi.unstubAllGlobals())

  const onPage = (protocol: string) => vi.stubGlobal('location', { ...window.location, protocol })

  it('accepts https always', () => {
    onPage('https:')
    expect(isSafeDownloadUrl('https://minio.test/a?sig=1')).toBe(true)
  })

  it('rejects http on an https page', () => {
    onPage('https:')
    expect(isSafeDownloadUrl('http://minio.test/a')).toBe(false)
  })

  it('accepts http only when the page itself is http', () => {
    onPage('http:')
    expect(isSafeDownloadUrl('http://localhost:9000/a')).toBe(true)
  })

  it('rejects javascript:, data: and blob: urls', () => {
    onPage('http:')
    for (const u of ['javascript:alert(1)', 'data:text/html,x', 'blob:https://x/1', '']) {
      expect(isSafeDownloadUrl(u)).toBe(false)
    }
  })
})
