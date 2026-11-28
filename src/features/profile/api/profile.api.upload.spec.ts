import type { InternalAxiosRequestConfig } from 'axios'
import { afterEach, describe, expect, it } from 'vitest'

import { http } from '@/lib/http'

import { profileApi } from './profile.api'

// Memakai instance http asli (tanpa mock apiClient) supaya transformRequest axios ikut berjalan:
// default Content-Type JSON akan membuat FormData diserialisasi menjadi JSON.
describe('profileApi.uploadAvatar request', () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
  })

  it('mengirim multipart/form-data dengan FormData berisi file', async () => {
    let captured: InternalAxiosRequestConfig | undefined
    http.defaults.adapter = async (config) => {
      captured = config
      return {
        data: { success: true, data: {} },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }
    }

    const file = new File([new Uint8Array([1, 2, 3])], 'a.png', { type: 'image/png' })
    await profileApi.uploadAvatar(file)

    expect(captured?.url).toBe('/users/me/avatar')
    expect(captured?.method).toBe('post')
    expect(String(captured?.headers.getContentType())).toContain('multipart/form-data')
    expect(captured?.data).toBeInstanceOf(FormData)
    expect((captured?.data as FormData).get('file')).toBeInstanceOf(File)
  })
})
