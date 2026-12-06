import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const upload = vi.hoisted(() => vi.fn())
const invalidate = vi.hoisted(() => vi.fn())
vi.mock('@/features/storage/api/storage.api', () => ({ storageApi: { upload } }))
vi.mock('@/features/storage/api/storage.queries', () => ({
  useInvalidateStorage: () => invalidate,
}))

import UploadDialog from './UploadDialog.vue'

const file = (name: string) => new File([new Uint8Array(10)], name)
const RouterLinkStub = {
  props: ['to'],
  template: '<a data-test="upgrade" :href="JSON.stringify(to)"><slot /></a>',
}

function mountDialog(props: Record<string, unknown> = {}) {
  return mount(UploadDialog, {
    props: { open: true, ...props },
    global: { stubs: { RouterLink: RouterLinkStub } },
    attachTo: document.body,
  })
}

async function pick(files: File[]) {
  const input = document.body.querySelector('input[type="file"]') as HTMLInputElement
  Object.defineProperty(input, 'files', { value: files, configurable: true })
  input.dispatchEvent(new Event('change'))
  await flushPromises()
}

describe('UploadDialog', () => {
  beforeEach(() => {
    upload.mockReset().mockResolvedValue({})
    invalidate.mockReset()
    document.body.innerHTML = ''
  })

  it('shows one row per picked file', async () => {
    const w = mountDialog()
    await pick([file('a.pdf'), file('b.png')])
    const rows = document.body.querySelectorAll('[data-test="upload-row"]')
    expect(rows).toHaveLength(2)
    expect(document.body.textContent).toContain('a.pdf')
    expect(document.body.textContent).toContain('Berhasil')
    expect(upload).toHaveBeenCalledTimes(2)
    expect(invalidate).toHaveBeenCalledTimes(1)
    w.unmount()
  })

  it('shows the rejection reason for invalid files', async () => {
    const w = mountDialog()
    await pick([file('x.svg')])
    expect(document.body.textContent).toContain('Ekstensi .svg tidak didukung.')
    expect(upload).not.toHaveBeenCalled()
    w.unmount()
  })

  it('shows quota message and upgrade link when blocked', async () => {
    upload.mockResolvedValueOnce({}).mockRejectedValueOnce({
      response: { status: 409, data: { code: 'STORAGE_QUOTA_EXCEEDED' } },
    })
    const w = mountDialog()
    await pick([file('a.pdf'), file('b.pdf'), file('c.pdf'), file('d.pdf')])
    expect(document.body.textContent).toContain('Kuota storage penuh. 2 file belum diunggah.')
    expect(document.body.querySelector('[data-test="upgrade"]')).not.toBeNull()
    w.unmount()
  })

  it('queues initialFiles immediately', async () => {
    const w = mountDialog({ initialFiles: [file('drop.pdf')] })
    await flushPromises()
    expect(document.body.querySelectorAll('[data-test="upload-row"]')).toHaveLength(1)
    expect(upload).toHaveBeenCalledTimes(1)
    w.unmount()
  })

  it('queues files dropped on the dropzone', async () => {
    const w = mountDialog()
    const zone = document.body.querySelector('[data-test="dropzone"]') as HTMLElement
    const ev = new Event('drop', { bubbles: true, cancelable: true })
    Object.defineProperty(ev, 'dataTransfer', { value: { files: [file('d.pdf')] } })
    zone.dispatchEvent(ev)
    await flushPromises()
    expect(upload).toHaveBeenCalledTimes(1)
    w.unmount()
  })

  it('resets the input value after selection', async () => {
    const w = mountDialog()
    const input = document.body.querySelector('input[type="file"]') as HTMLInputElement
    const set = vi.fn()
    Object.defineProperty(input, 'value', { set, get: () => '', configurable: true })
    await pick([file('a.pdf')])
    expect(set).toHaveBeenCalledWith('')
    w.unmount()
  })

  it('emits close on Escape and keeps uploading after unmount, firing invalidate once', async () => {
    let resolve!: () => void
    upload.mockImplementationOnce(() => new Promise<void>((r) => (resolve = r)))
    const w = mountDialog()
    await pick([file('a.pdf')])
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(w.emitted('close')).toHaveLength(1)
    w.unmount()
    resolve()
    await flushPromises()
    expect(invalidate).toHaveBeenCalledTimes(1)
  })

  it('does not queue initialFiles while closed, then queues once opened', async () => {
    const files = [file('drop.pdf')]
    const w = mountDialog({ open: false, initialFiles: files })
    await flushPromises()
    expect(upload).not.toHaveBeenCalled()
    await w.setProps({ open: true })
    await flushPromises()
    expect(upload).toHaveBeenCalledTimes(1)
    await w.setProps({ open: false })
    await w.setProps({ open: true })
    await flushPromises()
    expect(upload).toHaveBeenCalledTimes(1)
    await w.setProps({ initialFiles: [file('lain.pdf')] })
    await flushPromises()
    expect(upload).toHaveBeenCalledTimes(2)
    w.unmount()
  })

  it('Coba lagi resumes queued files after a quota block', async () => {
    upload
      .mockRejectedValueOnce({
        response: { status: 409, data: { code: 'STORAGE_QUOTA_EXCEEDED' } },
      })
      .mockResolvedValue({})
    const w = mountDialog()
    await pick([file('a.pdf'), file('b.pdf')])
    const retry = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Coba lagi'),
    ) as HTMLButtonElement
    expect(document.body.querySelector('[role="alert"]')!.textContent).toContain(
      '1 file belum diunggah.',
    )
    retry.click()
    await flushPromises()
    expect(upload).toHaveBeenCalledTimes(3) // file pemicu 409 diulang, lalu b.pdf
    expect(document.body.querySelector('[role="alert"]')).toBeNull()
    w.unmount()
  })

  it('hides the waiting sentence when nothing is waiting', async () => {
    upload.mockRejectedValueOnce({
      response: { status: 409, data: { code: 'STORAGE_QUOTA_EXCEEDED' } },
    })
    const w = mountDialog()
    await pick([file('a.pdf')])
    const alert = document.body.querySelector('[role="alert"]')!
    expect(alert.textContent).toContain('Kuota storage penuh.')
    expect(alert.textContent).not.toContain('belum diunggah')
    w.unmount()
  })

  it('uses "Upgrade plan" for the upgrade link', async () => {
    upload.mockRejectedValueOnce({
      response: { status: 409, data: { code: 'STORAGE_QUOTA_EXCEEDED' } },
    })
    const w = mountDialog()
    await pick([file('a.pdf')])
    expect(document.body.querySelector('[data-test="upgrade"]')!.textContent).toContain(
      'Upgrade plan',
    )
    w.unmount()
  })

  it('focuses "Pilih file" on open and restores focus to the opener on close', async () => {
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()
    const w = mountDialog({ open: false })
    await w.setProps({ open: true })
    await flushPromises()
    const pickBtn = Array.from(document.body.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Pilih file',
    )
    expect(document.activeElement).toBe(pickBtn)
    await w.setProps({ open: false })
    await flushPromises()
    expect(document.activeElement).toBe(opener)
    w.unmount()
  })

  it('titles the dialog "Upload file"', () => {
    const w = mountDialog()
    expect(document.body.querySelector('[role="dialog"]')!.getAttribute('aria-label')).toBe(
      'Upload file',
    )
    w.unmount()
  })

  it('separates the dot from the failure reason with spacing', async () => {
    const w = mountDialog()
    await pick([file('x.svg')])
    const dot = document.body.querySelector('[data-test="upload-row"] [aria-hidden="true"].mx-1')
    expect(dot?.textContent).toBe('·')
    w.unmount()
  })
})
