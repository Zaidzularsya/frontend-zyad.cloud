import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const download = vi.hoisted(() => vi.fn())
vi.mock('@/features/storage/api/storage.api', () => ({ storageApi: { download } }))

import type { StorageObject } from '../api/storage.api'
import FileDetailPanel from './FileDetailPanel.vue'

const file = (over: Partial<StorageObject> = {}): StorageObject => ({
  id: 'f1',
  organization_id: 'o1',
  storage_key: 'k',
  filename: 'laporan.pdf',
  mime_type: 'application/pdf',
  size_bytes: 2048,
  class: 'private',
  created_by: 'u1',
  created_at: '2026-12-01T03:00:00Z',
  updated_at: '2026-12-01T03:00:00Z',
  owner_name: 'Budi',
  category: 'document',
  origin: 'manual',
  ...over,
})

async function mountPanel(f = file(), props: Record<string, unknown> = {}) {
  const w = mount(FileDetailPanel, { props: { file: f, canManage: true, busy: false, ...props } })
  await flushPromises()
  return w
}
const hasButton = (w: ReturnType<typeof mount>, text: string) =>
  w.findAll('button').some((b) => b.text().includes(text))

describe('FileDetailPanel', () => {
  beforeEach(() => {
    download.mockReset().mockResolvedValue({ download_url: 'https://x/y' })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('shows Ubah akses only for manual files when canManage', async () => {
    expect(hasButton(await mountPanel(), 'Ubah akses')).toBe(true)
    expect(hasButton(await mountPanel(file(), { canManage: false }), 'Ubah akses')).toBe(false)
  })

  it('has no Ubah akses for invoice files and labels the origin', async () => {
    const w = await mountPanel(file({ origin: 'invoice' }))
    expect(hasButton(w, 'Ubah akses')).toBe(false)
    expect(w.text()).toContain('Invoice')
  })

  it('hides Hapus when not canManage', async () => {
    expect(hasButton(await mountPanel(), 'Hapus')).toBe(true)
    expect(hasButton(await mountPanel(file(), { canManage: false }), 'Hapus')).toBe(false)
  })

  it('shows Salin link only for public files with a public_url', async () => {
    expect(hasButton(await mountPanel(), 'Salin link')).toBe(false)
    expect(hasButton(await mountPanel(file({ class: 'public' })), 'Salin link')).toBe(false)
    const w = await mountPanel(file({ class: 'public', public_url: 'https://p/x' }))
    expect(hasButton(w, 'Salin link')).toBe(true)
    await w
      .findAll('button')
      .find((b) => b.text().includes('Salin link'))!
      .trigger('click')
    expect(w.emitted('copy-link')).toHaveLength(1)
  })

  it('keeps Unduh working when the preview fails', async () => {
    download.mockRejectedValue(new Error('x'))
    const w = await mountPanel(file({ filename: 'foto.png', category: 'image' }))
    expect(w.text()).toContain('Pratinjau tidak tersedia')
    await w
      .findAll('button')
      .find((b) => b.text().includes('Unduh'))!
      .trigger('click')
    expect(w.emitted('download')).toHaveLength(1)
  })

  it('renders an img preview for images and fetches inline', async () => {
    const w = await mountPanel(file({ filename: 'foto.png', category: 'image' }))
    expect(download).toHaveBeenCalledWith('f1', 'inline')
    expect(w.find('img').attributes('src')).toBe('https://x/y')
  })

  it('ignores a stale preview response after the file changes', async () => {
    let resolveFirst!: (v: unknown) => void
    download
      .mockReturnValueOnce(new Promise((r) => (resolveFirst = r)))
      .mockResolvedValueOnce({ download_url: 'https://new' })
    const w = mount(FileDetailPanel, {
      props: { file: file({ filename: 'a.png', category: 'image' }), canManage: true, busy: false },
    })
    await w.setProps({ file: file({ id: 'f2', filename: 'b.png', category: 'image' }) })
    await flushPromises()
    resolveFirst({ download_url: 'https://old' })
    await flushPromises()
    expect(w.find('img').attributes('src')).toBe('https://new')
  })

  it('rejects a non-http preview url', async () => {
    download.mockResolvedValue({ download_url: 'javascript:alert(1)' })
    const w = await mountPanel(file({ filename: 'foto.png', category: 'image' }))
    expect(w.find('img').exists()).toBe(false)
    expect(w.text()).toContain('Pratinjau tidak tersedia')
  })

  it('emits close and change-access', async () => {
    const w = await mountPanel()
    await w.find('[data-testid="detail-close"]').trigger('click')
    expect(w.emitted('close')).toHaveLength(1)
    await w
      .findAll('button')
      .find((b) => b.text().includes('Ubah akses'))!
      .trigger('click')
    expect(w.emitted('change-access')![0]).toEqual(['public'])
  })

  it('hides its own close button when hideClose is set', async () => {
    const w = await mountPanel(file(), { hideClose: true })
    expect(w.find('[data-testid="detail-close"]').exists()).toBe(false)
  })

  it('does not use an http preview url on an https page', async () => {
    vi.stubGlobal('location', { ...window.location, protocol: 'https:' })
    download.mockResolvedValue({ download_url: 'http://minio.test/a' })
    const w = await mountPanel(file({ filename: 'foto.png', mime_type: 'image/png' }))
    expect(w.find('img').exists()).toBe(false)
    expect(w.text()).toContain('Pratinjau tidak tersedia')
  })

  it('keeps actions in a footer outside the scrolling body and exposes the full name', async () => {
    const name = `${'sangat-panjang-'.repeat(12)}.pdf`
    const w = await mountPanel(file({ filename: name }))
    const body = w.get('[data-testid="detail-body"]')
    const actions = w.get('[data-testid="detail-actions"]')
    expect(body.element.contains(actions.element)).toBe(false)
    expect(actions.text()).toContain('Hapus file')
    expect(w.get('h2').attributes('title')).toBe(name)
  })

  it('refetches the preview URL when the same file is opened again', async () => {
    download
      .mockResolvedValueOnce({ download_url: 'https://x/first' })
      .mockResolvedValueOnce({ download_url: 'https://x/second' })
    const w = await mountPanel(file({ filename: 'foto.png', category: 'image' }), { openKey: 1 })
    expect(w.find('img').attributes('src')).toBe('https://x/first')
    await w.setProps({ openKey: 2 })
    await flushPromises()
    expect(download).toHaveBeenCalledTimes(2)
    expect(w.find('img').attributes('src')).toBe('https://x/second')
  })

  it('labels the scroll body as a region and leaves room below the last row', async () => {
    const w = await mountPanel()
    const body = w.get('[data-testid="detail-body"]')
    expect(body.attributes('role')).toBe('region')
    expect(body.classes()).toContain('pb-10')
  })

  it('keeps the PDF link-only preview compact', async () => {
    const w = await mountPanel()
    expect(w.get('[data-testid="preview"]').classes()).toContain('min-h-16')
  })
})
