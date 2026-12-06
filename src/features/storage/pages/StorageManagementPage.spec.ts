import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia, setActivePinia } from 'pinia'

const entitlementsSummary = vi.hoisted(() => vi.fn())
const listPage = vi.hoisted(() => vi.fn())
const summary = vi.hoisted(() => vi.fn())
const upload = vi.hoisted(() => vi.fn())
const del = vi.hoisted(() => vi.fn())
const download = vi.hoisted(() => vi.fn())
const changeAccess = vi.hoisted(() => vi.fn())
const toastSuccess = vi.hoisted(() => vi.fn())
const toastError = vi.hoisted(() => vi.fn())
vi.mock('@/features/entitlements/api/entitlements.api', () => ({
  entitlementsApi: { summary: entitlementsSummary },
}))
vi.mock('@/features/storage/api/storage.api', () => ({
  storageApi: { listPage, summary, upload, delete: del, download, changeAccess },
}))
vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({ success: toastSuccess, error: toastError }),
}))

import { useAuthStore } from '@/stores/auth.store'
import type { StorageObject } from '../api/storage.api'
import StorageManagementPage from './StorageManagementPage.vue'

const MB = 1024 * 1024
const storageItem = (over: Record<string, unknown> = {}) => ({
  feature_key: 'storage.max_bytes',
  module: 'storage',
  name: 'Storage',
  state: 'quota',
  limit: 500 * MB,
  used: 999 * MB, // sengaja berbeda: used harus dari endpoint summary storage
  remaining: 0,
  reset_strategy: 'never',
  at_limit: false,
  ...over,
})
const storageSummary = (used: number) => ({
  used_bytes: used,
  limit_bytes: null,
  categories: [],
  landing_media: { count: 0, size_bytes: 0 },
})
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
const page = (data: StorageObject[]) => ({
  data,
  meta: { page: 1, per_page: 30, total: data.length, total_pages: 1 },
})

const mounted: VueWrapper[] = []

async function mountPage(permissions: string[] = ['storage.object.read', 'storage.object.manage']) {
  setActivePinia(createPinia())
  useAuthStore().user = { id: 'u', name: 'U', email: 'u@x.id', permissions } as never
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const w = mount(StorageManagementPage, {
    attachTo: document.body,
    global: {
      plugins: [[VueQueryPlugin, { queryClient: client }]],
      stubs: { RouterLink: { template: '<a><slot /></a>' } },
    },
  })
  mounted.push(w)
  await flushPromises()
  return { w, client }
}

const rowButtons = (w: VueWrapper) => w.findAll('[data-testid="file-row"]')
const detailPane = (w: VueWrapper) => w.get('[data-testid="pane-detail"]')
const summaryPane = (w: VueWrapper) => w.get('[data-testid="pane-summary"]')
const isInert = (el: { attributes: (n: string) => string | undefined }) =>
  el.attributes('inert') !== undefined
const buttonByText = (root: ParentNode, text: string) =>
  Array.from(root.querySelectorAll('button')).find((b) => b.textContent?.includes(text))

describe('StorageManagementPage usage indicator', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
    listPage.mockReset().mockResolvedValue(page([]))
    upload.mockReset()
    del.mockReset()
    download.mockReset()
    changeAccess.mockReset()
    toastSuccess.mockReset()
    toastError.mockReset()
    summary.mockReset().mockResolvedValue(storageSummary(1 * MB))
    entitlementsSummary.mockReset().mockResolvedValue([storageItem()])
  })
  afterEach(() => {
    // Listener drag-and-drop ada di window; halaman sisa dari tes lain harus dilepas.
    mounted.splice(0).forEach((w) => w.unmount())
    document.body.innerHTML = ''
  })

  it('shows used from the storage summary and limit from the entitlement', async () => {
    summary.mockResolvedValue(storageSummary(120 * MB))
    const { w } = await mountPage()
    const text = w.text().replace(/\s+/g, ' ')
    expect(text).toContain('120.0 MB')
    expect(text).toContain('dari 500.0 MB')
    expect(w.get('[data-testid="gauge"]').attributes('aria-label')).toBe(
      '120.0 MB dari 500.0 MB terpakai',
    )
    expect(text).not.toContain('kuota penuh')
  })

  it('marks the gauge as full when the entitlement says at_limit', async () => {
    summary.mockResolvedValue(storageSummary(500 * MB))
    entitlementsSummary.mockResolvedValue([storageItem({ at_limit: true })])
    const { w } = await mountPage()
    expect(w.text()).toContain('kuota penuh')
  })

  it('shows no limit when storage is unlimited or absent', async () => {
    summary.mockResolvedValue(storageSummary(120 * MB))
    entitlementsSummary.mockResolvedValue([])
    const { w } = await mountPage()
    expect(w.text()).toContain('tanpa batas')
    expect(w.get('[data-testid="gauge"]').attributes('aria-label')).toContain('tanpa batas')
  })

  it('shows "penuh" when used >= limit even if the entitlement is stale', async () => {
    summary.mockResolvedValue(storageSummary(500 * MB))
    entitlementsSummary.mockResolvedValue([storageItem({ at_limit: false })])
    const { w } = await mountPage()
    expect(w.text()).toContain('kuota penuh')
  })

  it('shows the full-quota banner in bytes with an upgrade link', async () => {
    summary.mockResolvedValue(storageSummary(500 * MB))
    entitlementsSummary.mockResolvedValue([storageItem({ at_limit: true, used: null })])
    const { w } = await mountPage()
    const banner = w.get('[role="status"]')
    expect(banner.text()).toContain('500.0 MB dari 500.0 MB')
    expect(banner.text()).toContain('Upgrade plan')
  })

  it('shows no banner when there is room', async () => {
    summary.mockResolvedValue(storageSummary(120 * MB))
    const { w } = await mountPage()
    expect(w.find('[role="status"]').exists()).toBe(false)
  })

  it('turns the gauge red only when full, not at 92%', async () => {
    summary.mockResolvedValue(storageSummary(460 * MB))
    const { w } = await mountPage()
    const fill = w.get('[data-testid="gauge-fill"]')
    expect(fill.classes()).toContain('stroke-sky-600')
    expect(fill.classes()).not.toContain('stroke-red-600')
  })

  it('invalidates entitlements after a successful upload', async () => {
    upload.mockResolvedValue({})
    const { w, client } = await mountPage()
    const spy = vi.spyOn(client, 'invalidateQueries')
    await buttonByText(w.element, 'Upload file')!.click()
    await flushPromises()
    const input = document.body.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', {
      value: [new File([new Uint8Array(10)], 'a.pdf')],
      configurable: true,
    })
    input.dispatchEvent(new Event('change'))
    await flushPromises()
    expect(upload).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith({ queryKey: ['entitlements'] })
  })

  it('invalidates entitlements after a successful delete', async () => {
    listPage.mockResolvedValue(page([file()]))
    del.mockResolvedValue(null)
    const { w, client } = await mountPage()
    const spy = vi.spyOn(client, 'invalidateQueries')
    await rowButtons(w)[0]!.trigger('click')
    await buttonByText(w.element, 'Hapus file')!.click()
    await flushPromises()
    await buttonByText(document.body.querySelector('[role="dialog"]')!, 'Hapus file')!.click()
    await flushPromises()
    expect(del).toHaveBeenCalledWith('f1')
    expect(spy).toHaveBeenCalledWith({ queryKey: ['entitlements'] })
  })
})

describe('StorageManagementPage detail flow', () => {
  afterEach(() => {
    mounted.splice(0).forEach((w) => w.unmount())
  })

  beforeEach(() => {
    document.body.innerHTML = ''
    listPage.mockReset().mockResolvedValue(page([file(), file({ id: 'f2', filename: 'b.png' })]))
    summary.mockReset().mockResolvedValue(storageSummary(1 * MB))
    entitlementsSummary.mockReset().mockResolvedValue([storageItem()])
    download.mockReset().mockResolvedValue({ download_url: 'https://x.test/f' })
    del.mockReset().mockResolvedValue(null)
    changeAccess.mockReset()
    toastSuccess.mockReset()
    toastError.mockReset()
  })

  it('swaps panes when a row is clicked and Esc returns to the summary', async () => {
    const { w } = await mountPage()
    expect(isInert(detailPane(w))).toBe(true)
    expect(isInert(summaryPane(w))).toBe(false)

    await rowButtons(w)[0]!.trigger('click')
    expect(isInert(detailPane(w))).toBe(false)
    expect(detailPane(w).attributes('aria-hidden')).toBe('false')
    expect(isInert(summaryPane(w))).toBe(true)
    expect(detailPane(w).text()).toContain('laporan.pdf')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(isInert(detailPane(w))).toBe(true)
    expect(isInert(summaryPane(w))).toBe(false)
  })

  it('closes on the same row click and restores focus to the row', async () => {
    const { w } = await mountPage()
    const row = rowButtons(w)[0]!
    ;(row.element as HTMLElement).focus()
    await row.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(w.get('[data-testid="detail-close"]').element)
    await row.trigger('click')
    await flushPromises()
    expect(isInert(detailPane(w))).toBe(true)
    expect(document.activeElement).toBe(row.element)
  })

  it('closes the panel after the open file is deleted', async () => {
    const { w } = await mountPage()
    await rowButtons(w)[0]!.trigger('click')
    listPage.mockResolvedValue(page([file({ id: 'f2', filename: 'b.png' })]))
    await buttonByText(w.element, 'Hapus file')!.click()
    await flushPromises()
    await buttonByText(document.body.querySelector('[role="dialog"]')!, 'Hapus file')!.click()
    await flushPromises()
    expect(isInert(detailPane(w))).toBe(true)
    expect(toastSuccess).toHaveBeenCalled()
  })

  it('warns that non-manual files also disappear from their origin', async () => {
    listPage.mockResolvedValue(page([file({ id: 'f3', filename: 'inv.pdf', origin: 'invoice' })]))
    const { w } = await mountPage()
    await rowButtons(w)[0]!.trigger('click')
    await buttonByText(w.element, 'Hapus file')!.click()
    await flushPromises()
    const dialog = document.body.querySelector('[role="dialog"]')!
    expect(dialog.textContent).toContain('juga akan hilang dari Invoice')
  })

  it('does not show the generic warning for manual uploads', async () => {
    const { w } = await mountPage()
    await rowButtons(w)[0]!.trigger('click')
    await buttonByText(w.element, 'Hapus file')!.click()
    await flushPromises()
    expect(document.body.querySelector('[role="dialog"]')!.textContent).not.toContain(
      'juga akan hilang',
    )
  })

  it('hides the Upload button without storage.object.manage', async () => {
    const { w } = await mountPage(['storage.object.read'])
    expect(buttonByText(w.element, 'Upload file')).toBeUndefined()
  })

  it('maps a concurrent change error to a specific toast', async () => {
    changeAccess.mockRejectedValue({
      response: { status: 409, data: { code: 'ASSET_CONCURRENT_CHANGE', message: 'raw' } },
    })
    const { w } = await mountPage()
    await rowButtons(w)[0]!.trigger('click')
    await buttonByText(w.element, 'Ubah akses ke publik')!.click()
    await flushPromises()
    expect(toastError).toHaveBeenCalledWith(
      'File baru saja diubah di tempat lain. Daftar sudah diperbarui.',
    )
  })

  it('refreshes storage queries on a concurrent change error', async () => {
    changeAccess.mockRejectedValue({
      response: { status: 409, data: { code: 'ASSET_CONCURRENT_CHANGE' } },
    })
    const { w, client } = await mountPage()
    const spy = vi.spyOn(client, 'invalidateQueries')
    await rowButtons(w)[0]!.trigger('click')
    await buttonByText(w.element, 'Ubah akses ke publik')!.click()
    await flushPromises()
    expect(spy).toHaveBeenCalledWith({ queryKey: ['storage'] })
  })

  it('explains that access is unchanged when storage cleanup fails', async () => {
    changeAccess.mockRejectedValue({
      response: { status: 500, data: { code: 'STORAGE_CLEANUP_FAILED', message: 'raw' } },
    })
    const { w } = await mountPage()
    await rowButtons(w)[0]!.trigger('click')
    await buttonByText(w.element, 'Ubah akses ke publik')!.click()
    await flushPromises()
    expect(toastError).toHaveBeenCalledWith(
      'Akses file tidak diubah karena penyimpanan gagal diperbarui. Coba lagi.',
    )
  })

  it('reflects the new access immediately even if the list is still stale', async () => {
    // Daftar tetap mengembalikan versi lama (updated_at lebih lama) setelah PATCH.
    changeAccess.mockResolvedValue(
      file({
        class: 'public',
        public_url: 'https://m.test/f1',
        updated_at: '2026-12-02T00:00:00Z',
      }),
    )
    const { w } = await mountPage()
    await rowButtons(w)[0]!.trigger('click')
    await buttonByText(w.element, 'Ubah akses ke publik')!.click()
    await flushPromises()
    expect(buttonByText(w.element, 'Ubah akses ke publik')).toBeUndefined()
    expect(buttonByText(w.element, 'Ubah akses ke privat')).toBeDefined()
    expect(buttonByText(w.element, 'Salin link')).toBeDefined()
    await buttonByText(w.element, 'Ubah akses ke privat')!.click()
    await flushPromises()
    expect(changeAccess).toHaveBeenLastCalledWith('f1', 'private')
  })

  it('toasts the new access after a successful change', async () => {
    changeAccess.mockResolvedValue(file({ class: 'public' }))
    const { w } = await mountPage()
    await rowButtons(w)[0]!.trigger('click')
    await buttonByText(w.element, 'Ubah akses ke publik')!.click()
    await flushPromises()
    expect(changeAccess).toHaveBeenCalledWith('f1', 'public')
    expect(toastSuccess).toHaveBeenCalledWith('Akses diubah ke publik')
  })

  it('lists the three newest files of the workspace in the Terbaru row and opens detail', async () => {
    const all = [
      file({ id: 'a', filename: 'a.pdf', created_at: '2026-12-01T00:00:00Z' }),
      file({ id: 'b', filename: 'b.pdf', created_at: '2026-12-04T00:00:00Z' }),
      file({ id: 'c', filename: 'c.pdf', created_at: '2026-12-03T00:00:00Z' }),
      file({ id: 'd', filename: 'd.pdf', created_at: '2026-12-02T00:00:00Z' }),
    ]
    listPage.mockImplementation(async (params: Record<string, unknown>) =>
      page(
        params.sort === 'created_at' && params.order === 'desc'
          ? [...all]
              .sort((x, y) => Date.parse(y.created_at) - Date.parse(x.created_at))
              .slice(0, Number(params.per_page))
          : all,
      ),
    )
    const { w } = await mountPage()
    expect(listPage).toHaveBeenCalledWith({
      page: 1,
      per_page: 3,
      sort: 'created_at',
      order: 'desc',
    })
    const items = w.findAll('[data-testid="recent-item"]')
    expect(items.map((i) => i.text())).toEqual([
      expect.stringContaining('b.pdf'),
      expect.stringContaining('c.pdf'),
      expect.stringContaining('d.pdf'),
    ])
    await items[0]!.trigger('click')
    expect(detailPane(w).text()).toContain('b.pdf')
  })

  it('keeps Terbaru independent of the list search and sort', async () => {
    const newest = file({ id: 'n', filename: 'newest.pdf', created_at: '2026-12-05T00:00:00Z' })
    const old = file({ id: 'o', filename: 'old.pdf', created_at: '2026-12-01T00:00:00Z' })
    listPage.mockImplementation(async (params: Record<string, unknown>) => {
      if (params.per_page === 3) return page([newest])
      return page(params.q === 'old' ? [old] : [newest, old])
    })
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const { w } = await mountPage()
      await w.get('input[type="search"]').setValue('old')
      await vi.advanceTimersByTimeAsync(400)
      await flushPromises()
      expect(rowButtons(w).map((r) => r.text())).toEqual([expect.stringContaining('old.pdf')])
      const items = w.findAll('[data-testid="recent-item"]')
      expect(items).toHaveLength(1)
      expect(items[0]!.text()).toContain('newest.pdf')
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the previous list visible while a new search is loading', async () => {
    let resolveSearch!: (v: unknown) => void
    listPage.mockImplementation((params: Record<string, unknown>) => {
      if (params.q === 'zz') return new Promise((r) => (resolveSearch = r))
      return Promise.resolve(page([file(), file({ id: 'f2', filename: 'b.png' })]))
    })
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const { w } = await mountPage()
      expect(rowButtons(w)).toHaveLength(2)
      await w.get('input[type="search"]').setValue('zz')
      await vi.advanceTimersByTimeAsync(400)
      await flushPromises()
      expect(rowButtons(w)).toHaveLength(2)
      expect(w.find('[aria-busy="true"]').exists()).toBe(false)
      resolveSearch(page([]))
      await flushPromises()
      expect(rowButtons(w)).toHaveLength(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('hides the Terbaru row when there are no files', async () => {
    listPage.mockResolvedValue(page([]))
    const { w } = await mountPage()
    expect(w.find('[data-testid="recent-row"]').exists()).toBe(false)
  })

  it('opens the upload dialog with dropped files', async () => {
    const { w } = await mountPage()
    const dropped = new File([new Uint8Array(10)], 'drop.pdf')
    await w.get('[data-testid="page-root"]').trigger('drop', {
      dataTransfer: { files: [dropped], types: ['Files'] },
    })
    await flushPromises()
    expect(document.body.textContent).toContain('drop.pdf')
  })

  it('prevents the browser default for file drags and drops while the dialog is open', async () => {
    upload.mockReset()
    const { w } = await mountPage()
    await buttonByText(w.element, 'Upload file')!.click()
    await flushPromises()
    expect(
      document.body.querySelectorAll('[role="dialog"][aria-label="Upload file"]'),
    ).toHaveLength(1)
    const fire = (type: string) => {
      const ev = new Event(type, { bubbles: true, cancelable: true })
      Object.defineProperty(ev, 'dataTransfer', {
        value: { types: ['Files'], files: [new File([new Uint8Array(10)], 'out.pdf')] },
      })
      document.body.dispatchEvent(ev)
      return ev
    }
    expect(fire('dragenter').defaultPrevented).toBe(true)
    expect(fire('dragover').defaultPrevented).toBe(true)
    expect(fire('drop').defaultPrevented).toBe(true)
    await flushPromises()
    expect(
      document.body.querySelectorAll('[role="dialog"][aria-label="Upload file"]'),
    ).toHaveLength(1)
    expect(upload).not.toHaveBeenCalled()
    expect(document.body.textContent).not.toContain('out.pdf')
  })

  it('opens detail in a modal below lg without rendering the pane', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    try {
      const { w } = await mountPage()
      expect(w.find('[data-testid="pane-detail"]').exists()).toBe(false)
      await rowButtons(w)[0]!.trigger('click')
      await flushPromises()
      const dialog = document.body.querySelector('[role="dialog"]')!
      expect(dialog.textContent).toContain('laporan.pdf')
      expect(document.body.querySelectorAll('[data-testid="detail-close"]')).toHaveLength(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('closes the panel, refreshes and toasts when the file is already gone (404)', async () => {
    changeAccess.mockRejectedValue({ response: { status: 404, data: { code: 'NOT_FOUND' } } })
    const { w, client } = await mountPage()
    const spy = vi.spyOn(client, 'invalidateQueries')
    await rowButtons(w)[0]!.trigger('click')
    await buttonByText(w.element, 'Ubah akses ke publik')!.click()
    await flushPromises()
    expect(toastError).toHaveBeenCalledWith('File sudah tidak ada.')
    expect(isInert(detailPane(w))).toBe(true)
    expect(spy).toHaveBeenCalledWith({ queryKey: ['storage'] })
  })

  it('handles 404 on download and on delete the same way', async () => {
    download.mockRejectedValue({ response: { status: 404 } })
    const { w } = await mountPage()
    await rowButtons(w)[0]!.trigger('click')
    await buttonByText(w.element, 'Unduh')!.click()
    await flushPromises()
    expect(toastError).toHaveBeenCalledWith('File sudah tidak ada.')
    expect(isInert(detailPane(w))).toBe(true)

    toastError.mockReset()
    del.mockRejectedValue({ response: { status: 404 } })
    await rowButtons(w)[1]!.trigger('click')
    await buttonByText(w.element, 'Hapus file')!.click()
    await flushPromises()
    await buttonByText(document.body.querySelector('[role="dialog"]')!, 'Hapus file')!.click()
    await flushPromises()
    expect(toastError).toHaveBeenCalledWith('File sudah tidak ada.')
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  })

  it('below lg: one close control, focused, and Esc with upload dialog open keeps the detail', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
    try {
      const { w } = await mountPage()
      await rowButtons(w)[0]!.trigger('click')
      await flushPromises()
      const dialog = document.body.querySelector('[role="dialog"]')!
      expect(dialog.querySelectorAll('button[aria-label^="Tutup"]')).toHaveLength(1)
      expect(document.activeElement).toBe(dialog.querySelector('button[aria-label="Tutup"]'))

      await buttonByText(w.element, 'Upload file')!.click()
      await flushPromises()
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await flushPromises()
      expect(
        document.body.querySelector('[role="dialog"][aria-label="Detail file"]'),
      ).not.toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
