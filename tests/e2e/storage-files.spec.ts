import { expect, test, type Page, type Route } from '@playwright/test'

/**
 * Storage > Files page against the `preview` build with a stubbed API.
 * Needs Chromium once: `npx playwright install chromium`.
 */

interface StubFile {
  id: string
  organization_id: string
  storage_key: string
  filename: string
  mime_type: string
  size_bytes: number
  class: 'public' | 'private'
  created_by: string
  created_at: string
  updated_at: string
  owner_name?: string
  category: 'document' | 'image' | 'video' | 'audio' | 'archive'
  origin: 'manual' | 'invoice'
  public_url?: string
}

function json(route: Route, data: unknown, meta?: unknown) {
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ success: true, data, ...(meta ? { meta } : {}) }),
  })
}

function makeFile(over: Partial<StubFile> & Pick<StubFile, 'id' | 'filename'>): StubFile {
  return {
    organization_id: 'org-1',
    storage_key: `org-1/${over.id}`,
    mime_type: 'application/pdf',
    size_bytes: 2048,
    class: 'private',
    created_by: 'user-1',
    created_at: '2026-12-01T03:00:00Z',
    updated_at: '2026-12-01T03:00:00Z',
    owner_name: 'Budi Santoso',
    category: 'document',
    origin: 'manual',
    ...over,
  }
}

const BASE_FILES: StubFile[] = [
  makeFile({ id: 'f-1', filename: 'laporan.pdf', created_at: '2026-12-05T03:00:00Z' }),
  makeFile({
    id: 'f-2',
    filename: 'foto-produk.png',
    mime_type: 'image/png',
    category: 'image',
    owner_name: '',
    created_at: '2026-12-04T03:00:00Z',
  }),
  makeFile({
    id: 'f-3',
    filename: 'INV-001.pdf',
    origin: 'invoice',
    created_at: '2026-12-03T03:00:00Z',
  }),
  makeFile({
    id: 'f-4',
    filename: 'musik.mp3',
    mime_type: 'audio/mpeg',
    category: 'audio',
    created_at: '2026-12-02T03:00:00Z',
  }),
]

interface Recorder {
  listQueries: URLSearchParams[]
  uploads: string[]
}

async function stubApi(page: Page, extra: StubFile[] = []): Promise<Recorder> {
  const rec: Recorder = { listQueries: [], uploads: [] }
  const files = [...extra, ...BASE_FILES]

  await page.route('**/api/v1/**', (route) => json(route, []))
  await page.route('**/api/v1/auth/me', (route) =>
    json(route, {
      id: 'user-1',
      name: 'QA',
      email: 'qa@example.com',
      permissions: ['storage.object.read', 'storage.object.manage'],
      roles: ['super_admin'],
    }),
  )
  await page.route('**/api/v1/users/me/organizations', (route) =>
    json(route, [
      {
        is_current: true,
        organization: { id: 'org-1', name: 'Org', slug: 'org', type: 'customer', status: 'active' },
      },
    ]),
  )
  await page.route(/\/api\/v1\/admin\/storage\/objects\/[^/]+$/, (route) => {
    const method = route.request().method()
    if (method === 'DELETE') return json(route, null)
    if (method === 'PATCH') return json(route, BASE_FILES[0])
    return json(route, BASE_FILES[0])
  })
  await page.route(/\/api\/v1\/admin\/storage\/objects\/[^/]+\/download/, (route) =>
    json(route, {
      object_key: 'k',
      download_url: 'https://files.example.com/x',
      method: 'GET',
      expires_at: '2026-12-06T04:00:00Z',
    }),
  )
  await page.route(/\/api\/v1\/admin\/storage\/objects\/summary(\?|$)/, (route) =>
    json(route, {
      used_bytes: 8192,
      limit_bytes: 1073741824,
      categories: [
        { key: 'document', count: 2, size_bytes: 4096 },
        { key: 'image', count: 1, size_bytes: 2048 },
        { key: 'audio', count: 1, size_bytes: 2048 },
      ],
      landing_media: { count: 0, size_bytes: 0 },
    }),
  )
  await page.route(/\/api\/v1\/admin\/storage\/objects(\?.*)?$/, async (route) => {
    const req = route.request()
    if (req.method() === 'POST') {
      const body = req.postDataBuffer()?.toString('latin1') ?? ''
      const name = /filename="([^"]+)"/.exec(body)?.[1] ?? 'unknown'
      rec.uploads.push(name)
      const created = makeFile({
        id: `new-${rec.uploads.length}`,
        filename: name,
        created_at: '2026-12-06T03:00:00Z',
      })
      files.unshift(created)
      return json(route, created)
    }
    const params = new URL(req.url()).searchParams
    rec.listQueries.push(params)
    const q = (params.get('q') ?? '').toLowerCase()
    const perPage = Number(params.get('per_page') ?? 30)
    const matched = files.filter((f) => f.filename.toLowerCase().includes(q))
    const data = matched.slice(0, perPage)
    return json(route, data, {
      page: 1,
      per_page: perPage,
      total: matched.length,
      total_pages: Math.max(1, Math.ceil(matched.length / perPage)),
    })
  })
  return rec
}

test.skip(({ isMobile }) => Boolean(isMobile), 'Desktop layout only')

const rows = (page: Page) => page.getByTestId('file-row')

test('page loads with the file list and storage summary', async ({ page }) => {
  await stubApi(page)
  await page.goto('/app/storage')

  await expect(page.getByRole('heading', { name: 'Files' })).toBeVisible()
  await expect(rows(page)).toHaveCount(4)
  await expect(rows(page).filter({ hasText: 'laporan.pdf' })).toBeVisible()
  // owner_name kosong jatuh ke label cadangan
  await expect(rows(page).filter({ hasText: 'foto-produk.png' })).toContainText('Tidak diketahui')
  await expect(page.getByRole('region', { name: 'Ringkasan storage' })).toContainText('8.0 KB')
})

test('row opens the detail, Esc closes it and focus returns to the row', async ({ page }) => {
  await stubApi(page)
  await page.goto('/app/storage')

  const row = rows(page).filter({ hasText: 'laporan.pdf' })
  await row.click()
  await expect(row).toHaveAttribute('aria-current', 'true')
  await expect(page.getByTestId('detail-close')).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(row).not.toHaveAttribute('aria-current', 'true')
  await expect(row).toBeFocused()
})

test('search sends q and filters the list', async ({ page }) => {
  const rec = await stubApi(page)
  await page.goto('/app/storage')
  await expect(rows(page)).toHaveCount(4)

  await page.getByRole('searchbox', { name: 'Cari file' }).fill('musik')
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page).first()).toContainText('musik.mp3')
  expect(rec.listQueries.some((p) => p.get('q') === 'musik')).toBe(true)
})

test('uploading a.pdf and b.mp3 succeeds and refetches the list', async ({ page }) => {
  const rec = await stubApi(page)
  await page.goto('/app/storage')
  await expect(rows(page)).toHaveCount(4)
  const listCalls = rec.listQueries.length

  await page.getByRole('button', { name: 'Upload file' }).click()
  const dialog = page.getByRole('dialog', { name: 'Upload file' })
  await dialog.locator('input[type="file"]').setInputFiles([
    { name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 a') },
    { name: 'b.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('ID3 b') },
  ])

  const uploadRows = dialog.locator('[data-test="upload-row"]')
  await expect(uploadRows).toHaveCount(2)
  await expect(uploadRows.filter({ hasText: 'a.pdf' })).toContainText('Berhasil')
  await expect(uploadRows.filter({ hasText: 'b.mp3' })).toContainText('Berhasil')
  expect(rec.uploads.sort()).toEqual(['a.pdf', 'b.mp3'])

  await expect.poll(() => rec.listQueries.length).toBeGreaterThan(listCalls)
  await dialog.getByRole('button', { name: 'Tutup', exact: true }).last().click()
  await expect(rows(page).filter({ hasText: 'a.pdf' })).toBeVisible()
  await expect(rows(page).filter({ hasText: 'b.mp3' })).toBeVisible()
})

test('a.svg is rejected with a message and nothing is uploaded', async ({ page }) => {
  const rec = await stubApi(page)
  await page.goto('/app/storage')

  await page.getByRole('button', { name: 'Upload file' }).click()
  const dialog = page.getByRole('dialog', { name: 'Upload file' })
  await dialog
    .locator('input[type="file"]')
    .setInputFiles([{ name: 'a.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') }])

  const row = dialog.locator('[data-test="upload-row"]').filter({ hasText: 'a.svg' })
  await expect(row).toContainText('Gagal')
  await expect(row).toContainText('Ekstensi .svg tidak didukung.')
  expect(rec.uploads).toEqual([])
})

test('390 px viewport has no horizontal overflow with a long filename in Terbaru', async ({
  page,
}) => {
  const longName = `${'laporan-keuangan-tahunan-'.repeat(8)}final.pdf`
  await stubApi(page, [
    makeFile({ id: 'f-long', filename: longName, created_at: '2026-12-06T03:00:00Z' }),
  ])
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/app/storage')

  await expect(page.getByTestId('recent-item').first()).toBeVisible()
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
})
