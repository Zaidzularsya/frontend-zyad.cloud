import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
}))

vi.mock('@/lib/http', () => ({ http: h }))

import { mailApi } from './mail.api'

const ok = (data: unknown) => ({ data: { success: true, message: 'ok', data } })

describe('mailApi', () => {
  beforeEach(() => {
    h.get.mockReset()
    h.post.mockReset()
    h.put.mockReset()
  })

  it('listTransports GET dan mengembalikan data', async () => {
    h.get.mockResolvedValue(ok([{ id: 't1' }]))
    await expect(mailApi.listTransports()).resolves.toEqual([{ id: 't1' }])
    expect(h.get).toHaveBeenCalledWith('/platform/mail/transports')
  })

  it('createTransport POST payload', async () => {
    const p = {
      name: 'Utama',
      host: 'smtp.example.test',
      port: 587,
      security: 'starttls' as const,
      username: 'u',
      password: 'x',
    }
    h.post.mockResolvedValue(ok({ id: 't1' }))
    await expect(mailApi.createTransport(p)).resolves.toEqual({ id: 't1' })
    expect(h.post).toHaveBeenCalledWith('/platform/mail/transports', p)
  })

  it('updateTransport PUT dan tetap mengirim password kosong', async () => {
    const p = {
      name: 'Utama',
      host: 'smtp.example.test',
      port: 587,
      security: 'starttls' as const,
      username: 'u',
      password: '',
    }
    h.put.mockResolvedValue(ok({ id: 't1' }))
    await mailApi.updateTransport('t1', p)
    expect(h.put).toHaveBeenCalledWith('/platform/mail/transports/t1', p)
    expect(h.put.mock.calls[0]?.[1]).toHaveProperty('password', '')
  })

  it('testTransport POST dengan body to', async () => {
    h.post.mockResolvedValue(ok({ status: 'ok' }))
    await expect(mailApi.testTransport('t1', 'a@example.test')).resolves.toEqual({ status: 'ok' })
    expect(h.post).toHaveBeenCalledWith('/platform/mail/transports/t1/test', {
      to: 'a@example.test',
    })
  })

  it('test tanpa alamat mengirim body kosong', async () => {
    h.post.mockResolvedValue(ok({ status: 'ok' }))
    await mailApi.testTransport('t1')
    await mailApi.testSender('billing', '')
    expect(h.post).toHaveBeenNthCalledWith(1, '/platform/mail/transports/t1/test', {})
    expect(h.post).toHaveBeenNthCalledWith(2, '/platform/mail/senders/billing/test', {})
  })

  it('listSenders GET', async () => {
    h.get.mockResolvedValue(ok([{ category: 'billing' }]))
    await expect(mailApi.listSenders()).resolves.toEqual([{ category: 'billing' }])
    expect(h.get).toHaveBeenCalledWith('/platform/mail/senders')
  })

  it('saveSender PUT per kategori', async () => {
    const p = {
      from_email: 'a@example.test',
      from_name: 'A',
      reply_to_email: '',
      reply_to_name: '',
      is_active: true,
    }
    h.put.mockResolvedValue(ok({ category: 'billing' }))
    await mailApi.saveSender('billing', p)
    expect(h.put).toHaveBeenCalledWith('/platform/mail/senders/billing', p)
  })

  it('testSender POST per kategori', async () => {
    h.post.mockResolvedValue(ok({ status: 'failed', error: 'x' }))
    await expect(mailApi.testSender('billing', 'a@example.test')).resolves.toEqual({
      status: 'failed',
      error: 'x',
    })
    expect(h.post).toHaveBeenCalledWith('/platform/mail/senders/billing/test', {
      to: 'a@example.test',
    })
  })
})
