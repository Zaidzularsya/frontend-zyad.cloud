import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'

const listPage = vi.hoisted(() => vi.fn())
vi.mock('@/features/storage/api/storage.api', () => ({ storageApi: { listPage } }))

import type { StorageObject } from '../api/storage.api'
import FileList from './FileList.vue'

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
const page = (data: unknown[]) => ({
  data,
  meta: { page: 1, per_page: 30, total: data.length, total_pages: 1 },
})

async function mountList(props: Record<string, unknown> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const w = mount(FileList, {
    props: { selectedId: null, canUpload: true, ...props },
    global: { plugins: [[VueQueryPlugin, { queryClient: client }]] },
  })
  await flushPromises()
  return w
}

describe('FileList', () => {
  beforeEach(() => {
    listPage.mockReset().mockResolvedValue(page([file()]))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders rows with an icon matching the extension', async () => {
    listPage.mockResolvedValue(page([file(), file({ id: 'f2', filename: 'foto.png' })]))
    const w = await mountList()
    const rows = w.findAll('[data-testid="file-row"]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toContain('laporan.pdf')
    expect(rows[0]!.text()).toContain('PDF')
    expect(rows[1]!.text()).toContain('foto.png')
  })

  it('shows Tidak diketahui when the owner is empty', async () => {
    listPage.mockResolvedValue(page([file({ owner_name: '' })]))
    const w = await mountList()
    expect(w.find('[data-testid="file-row"]').text()).toContain('Tidak diketahui')
  })

  it('searches after the 300 ms debounce', async () => {
    const w = await mountList()
    vi.useFakeTimers()
    await w.find('input[type="search"]').setValue('inv')
    await vi.advanceTimersByTimeAsync(299)
    expect(listPage.mock.calls.some((c) => c[0].q === 'inv')).toBe(false)
    await vi.advanceTimersByTimeAsync(2)
    await flushPromises()
    expect(listPage.mock.calls.some((c) => c[0].q === 'inv')).toBe(true)
  })

  it('filters by category', async () => {
    const w = await mountList()
    await w.find('[data-testid="category-image"]').trigger('click')
    await flushPromises()
    expect(listPage.mock.calls.some((c) => c[0].category === 'image')).toBe(true)
  })

  it('offers Reset filter on a filtered empty result and clears filters', async () => {
    const w = await mountList()
    listPage.mockResolvedValue(page([]))
    await w.find('[data-testid="category-video"]').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Tidak ada file yang cocok')
    listPage.mockResolvedValue(page([file()]))
    const reset = w.findAll('button').find((b) => b.text() === 'Reset filter')!
    await reset.trigger('click')
    await flushPromises()
    expect(w.findAll('[data-testid="file-row"]')).toHaveLength(1)
    expect(listPage.mock.calls.at(-1)![0].category).toBeUndefined()
  })

  it('invites the first upload when empty and canUpload', async () => {
    listPage.mockResolvedValue(page([]))
    const w = await mountList()
    const btn = w.findAll('button').find((b) => b.text() === 'Upload file pertama')!
    await btn.trigger('click')
    expect(w.emitted('upload')).toHaveLength(1)
  })

  it('hides the first-upload button when canUpload is false', async () => {
    listPage.mockResolvedValue(page([]))
    const w = await mountList({ canUpload: false })
    expect(w.text()).not.toContain('Upload file pertama')
  })

  it('shows Muat ulang on error', async () => {
    listPage.mockRejectedValue(new Error('boom'))
    const w = await mountList()
    expect(w.findAll('button').some((b) => b.text() === 'Muat ulang')).toBe(true)
  })

  it('emits select on row click and marks the selected row', async () => {
    const w = await mountList({ selectedId: 'f1' })
    const row = w.find('[data-testid="file-row"]')
    expect(row.attributes('aria-current')).toBe('true')
    await row.trigger('click')
    expect(w.emitted('select')![0]![0]).toMatchObject({ id: 'f1' })
  })

  it('emits files-loaded with the flattened files', async () => {
    const w = await mountList()
    const emitted = w.emitted('files-loaded')!
    expect(emitted.at(-1)![0]).toEqual([expect.objectContaining({ id: 'f1' })])
  })

  it('makes the scroll area focusable', async () => {
    const w = await mountList()
    expect(w.find('[data-testid="scroll-area"]').attributes('tabindex')).toBe('0')
  })

  describe('infinite scroll', () => {
    let instances: { cb: IntersectionObserverCallback; disconnect: ReturnType<typeof vi.fn> }[]
    beforeEach(() => {
      instances = []
      class FakeIO {
        disconnect = vi.fn()
        observe = vi.fn()
        constructor(cb: IntersectionObserverCallback) {
          instances.push({ cb, disconnect: this.disconnect })
        }
      }
      vi.stubGlobal('IntersectionObserver', FakeIO)
    })
    afterEach(() => {
      vi.unstubAllGlobals()
    })
    const pageN = (n: number, total: number) => ({
      data: [file({ id: `p${n}`, filename: `f${n}.pdf` })],
      meta: { page: n, per_page: 1, total, total_pages: total },
    })
    const fire = (isIntersecting: boolean) =>
      instances
        .at(-1)!
        .cb([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver)

    it('keeps loading while the sentinel stays visible and disconnects on unmount', async () => {
      listPage.mockImplementation(async (p: { page: number }) => pageN(p.page, 3))
      const w = await mountList()
      fire(true)
      await flushPromises()
      await flushPromises()
      expect(listPage.mock.calls.map((c) => c[0].page)).toEqual([1, 2, 3])
      w.unmount()
      expect(instances.at(-1)!.disconnect).toHaveBeenCalled()
    })

    it('shows Gagal memuat lagi with Coba lagi when the next page fails', async () => {
      listPage.mockImplementation(async (p: { page: number }) => {
        if (p.page === 2) throw new Error('x')
        return pageN(p.page, 2)
      })
      const w = await mountList()
      fire(true)
      await flushPromises()
      expect(w.text()).toContain('Gagal memuat lagi')
      expect(w.findAll('[data-testid="file-row"]')).toHaveLength(1)
      listPage.mockImplementation(async (p: { page: number }) => pageN(p.page, 2))
      await w
        .findAll('button')
        .find((b) => b.text() === 'Coba lagi')!
        .trigger('click')
      await flushPromises()
      expect(w.findAll('[data-testid="file-row"]')).toHaveLength(2)
    })
  })

  it('hides the column header and explains the empty state when nothing is uploaded', async () => {
    listPage.mockResolvedValue(page([]))
    const w = await mountList()
    expect(w.text()).not.toContain('Pemilik')
    expect(w.text()).toContain('Belum ada file')
    expect(w.text()).toContain('Unggahan Anda dan lampiran dari modul lain')
  })

  it('keeps the column header when there are files', async () => {
    const w = await mountList()
    expect(w.text()).toContain('Pemilik')
  })
})
