import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'

import { useUploadQueue } from './useUploadQueue'

const file = (name: string, size = 10) => new File([new Uint8Array(size)], name)

const quotaError = () => ({
  response: { status: 409, data: { code: 'STORAGE_QUOTA_EXCEEDED', message: 'penuh' } },
})

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((r) => (resolve = r))
  return { promise, resolve }
}

describe('useUploadQueue', () => {
  it('uploads valid files sequentially in add order', async () => {
    const order: string[] = []
    const gates = [deferred(), deferred()]
    let inflight = 0
    let maxInflight = 0
    const upload = vi.fn(async (f: File) => {
      order.push(f.name)
      inflight++
      maxInflight = Math.max(maxInflight, inflight)
      await gates[order.length - 1]!.promise
      inflight--
    })
    const onFinished = vi.fn()
    const q = useUploadQueue({ upload, onFinished })
    q.add([file('a.pdf'), file('b.png')])
    expect(q.running.value).toBe(true)
    expect(q.items.value.map((i) => i.status)).toEqual(['uploading', 'queued'])
    expect(q.waitingCount.value).toBe(1)
    gates[0]!.resolve()
    await flushPromises()
    gates[1]!.resolve()
    await flushPromises()
    expect(order).toEqual(['a.pdf', 'b.png'])
    expect(maxInflight).toBe(1)
    expect(q.items.value.map((i) => i.status)).toEqual(['done', 'done'])
    expect(q.running.value).toBe(false)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('fails invalid files immediately without calling upload', async () => {
    const upload = vi.fn().mockResolvedValue(undefined)
    const onFinished = vi.fn()
    const q = useUploadQueue({ upload, onFinished })
    q.add([file('logo.svg')])
    await flushPromises()
    expect(upload).not.toHaveBeenCalled()
    expect(q.items.value[0]!.status).toBe('failed')
    expect(q.items.value[0]!.error).toBe('Ekstensi .svg tidak didukung.')
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('fails zero-byte files', async () => {
    const upload = vi.fn().mockResolvedValue(undefined)
    const q = useUploadQueue({ upload, onFinished: vi.fn() })
    q.add([file('kosong.pdf', 0)])
    await flushPromises()
    expect(upload).not.toHaveBeenCalled()
    expect(q.items.value[0]!).toMatchObject({ status: 'failed', error: 'File kosong.' })
  })

  it('stops on quota error and keeps the rest queued', async () => {
    const upload = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(quotaError())
      .mockResolvedValue(undefined)
    const onFinished = vi.fn()
    const q = useUploadQueue({ upload, onFinished })
    q.add([file('a.pdf'), file('b.pdf'), file('c.pdf')])
    await flushPromises()
    expect(upload).toHaveBeenCalledTimes(2)
    expect(q.items.value.map((i) => i.status)).toEqual(['done', 'failed', 'queued'])
    expect(q.quotaBlocked.value).toBe(true)
    expect(q.waitingCount.value).toBe(1)
    expect(q.running.value).toBe(false)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('marks plain API errors failed with message and continues', async () => {
    const upload = vi
      .fn()
      .mockRejectedValueOnce({ response: { status: 500, data: { message: 'Server error' } } })
      .mockResolvedValueOnce(undefined)
    const onFinished = vi.fn()
    const q = useUploadQueue({ upload, onFinished })
    q.add([file('a.pdf'), file('b.pdf')])
    await flushPromises()
    expect(q.items.value[0]!).toMatchObject({ status: 'failed', error: 'Server error' })
    expect(q.items.value[1]!.status).toBe('done')
    expect(q.quotaBlocked.value).toBe(false)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('uses a fallback message when the error has no message', async () => {
    const upload = vi.fn().mockRejectedValue(new Error('network'))
    const q = useUploadQueue({ upload, onFinished: vi.fn() })
    q.add([file('a.pdf')])
    await flushPromises()
    expect(q.items.value[0]!.error).toBe('Gagal mengunggah file.')
  })

  it('appends files added during a run and fires onFinished once', async () => {
    const gate = deferred()
    const upload = vi
      .fn()
      .mockImplementationOnce(() => gate.promise)
      .mockResolvedValue(undefined)
    const onFinished = vi.fn()
    const q = useUploadQueue({ upload, onFinished })
    q.add([file('a.pdf')])
    q.add([file('b.pdf')])
    gate.resolve()
    await flushPromises()
    expect(upload).toHaveBeenCalledTimes(2)
    expect(q.items.value.map((i) => i.status)).toEqual(['done', 'done'])
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('assigns unique incrementing ids and clearFinished keeps queued items', async () => {
    const upload = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(quotaError())
    const q = useUploadQueue({ upload, onFinished: vi.fn() })
    q.add([file('a.pdf'), file('b.pdf'), file('c.pdf')])
    await flushPromises()
    const ids = q.items.value.map((i) => i.id)
    expect(new Set(ids).size).toBe(3)
    expect(ids).toEqual([...ids].sort((x, y) => x - y))
    q.clearFinished()
    expect(q.items.value.map((i) => i.file.name)).toEqual(['c.pdf'])
  })

  it('still treats the legacy QUOTA_EXCEEDED code as quota block', async () => {
    const upload = vi
      .fn()
      .mockRejectedValueOnce({ response: { status: 409, data: { code: 'QUOTA_EXCEEDED' } } })
    const q = useUploadQueue({ upload, onFinished: vi.fn() })
    q.add([file('a.pdf'), file('b.pdf')])
    await flushPromises()
    expect(q.quotaBlocked.value).toBe(true)
    expect(upload).toHaveBeenCalledTimes(1)
  })

  it('retry clears the block and resumes queued files', async () => {
    const upload = vi.fn().mockRejectedValueOnce(quotaError()).mockResolvedValue(undefined)
    const onFinished = vi.fn()
    const q = useUploadQueue({ upload, onFinished })
    q.add([file('a.pdf'), file('b.pdf')])
    await flushPromises()
    expect(q.items.value.map((i) => i.status)).toEqual(['failed', 'queued'])
    q.retry()
    await flushPromises()
    expect(q.quotaBlocked.value).toBe(false)
    expect(q.items.value.map((i) => i.status)).toEqual(['done', 'done'])
    expect(upload).toHaveBeenCalledTimes(3)
    expect(onFinished).toHaveBeenCalledTimes(2)
  })

  it('retry re-queues the file that hit the quota error and clears its error', async () => {
    const upload = vi.fn().mockRejectedValueOnce(quotaError()).mockResolvedValue(undefined)
    const q = useUploadQueue({ upload, onFinished: vi.fn() })
    q.add([file('only.pdf')])
    await flushPromises()
    expect(q.items.value[0]!).toMatchObject({ status: 'failed', error: 'Kuota storage penuh.' })
    expect(q.waitingCount.value).toBe(0)
    q.retry()
    await flushPromises()
    expect(upload).toHaveBeenCalledTimes(2)
    expect(q.items.value[0]!.status).toBe('done')
    expect(q.items.value[0]!.error).toBeUndefined()
  })

  it('retry does not resurrect ordinary failures', async () => {
    const upload = vi
      .fn()
      .mockRejectedValueOnce({ response: { status: 500, data: { message: 'x' } } })
      .mockRejectedValueOnce(quotaError())
    const q = useUploadQueue({ upload, onFinished: vi.fn() })
    q.add([file('a.pdf'), file('b.pdf')])
    await flushPromises()
    q.retry()
    await flushPromises()
    expect(upload).toHaveBeenCalledTimes(3)
    expect(q.items.value[0]!.status).toBe('failed')
  })
})
