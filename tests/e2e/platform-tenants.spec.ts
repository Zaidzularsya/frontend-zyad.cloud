import { expect, test, type Page } from '@playwright/test'

// E2E halaman detail tenant konsol platform terhadap stack LOKAL. Jalankan dengan:
//   E2E_NO_WEBSERVER=1 E2E_STAFF_PASSWORD=<password dev lokal> E2E_ADMIN_EMAIL=<email super admin lokal> \
//     E2E_BASE_URL=http://zyad.localhost:5175 npx playwright test tests/e2e/platform-tenants.spec.ts --project=chromium
// Sengaja hanya membaca: aksi Tangguhkan/Provision tidak dijalankan di sini agar tenant nyata di DB lokal
// tidak berubah status. Aksi itu diuji manual pada tenant uji.
const BASE = process.env.E2E_BASE_URL ?? 'http://zyad.localhost'
const PASSWORD = process.env.E2E_STAFF_PASSWORD ?? ''
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? ''

const ALL_TABS = [
  'Ringkasan',
  'Langganan & Fitur',
  'Pengguna',
  'Domain',
  'Storage',
  'Area Layanan',
  'Aktivitas',
]
const SUPPORT_TABS = ['Ringkasan', 'Pengguna', 'Domain', 'Aktivitas']

async function login(page: Page, email: string) {
  await page.goto(`${BASE}/auth/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Masuk' }).click()
  await page.waitForURL(/\/platform\//)
}

// Buka detail tenant pertama yang bukan org platform, kembalikan URL detailnya.
async function openFirstCustomerTenant(page: Page): Promise<string> {
  await page.goto(`${BASE}/platform/tenants`)
  const row = page.locator('table tbody tr').filter({ hasNotText: 'Org platform' }).first()
  await row.getByRole('link').first().click()
  await page.waitForURL(/\/platform\/tenants\/[0-9a-f-]{36}/)
  return page.url().split('?')[0]!
}

test.describe('Detail tenant platform', () => {
  test.skip(!PASSWORD, 'E2E_STAFF_PASSWORD kosong')
  test.skip(!ADMIN_EMAIL, 'E2E_ADMIN_EMAIL kosong')

  test.beforeEach(({ browserName }, testInfo) => {
    void browserName
    test.skip(testInfo.project.name !== 'chromium', 'hanya viewport desktop')
  })

  test('super admin melihat 7 tab dan tab Aktivitas termuat', async ({ page }) => {
    await login(page, ADMIN_EMAIL)
    await openFirstCustomerTenant(page)

    await expect(page.getByRole('tab')).toHaveText(ALL_TABS)
    await expect(page.getByRole('button', { name: 'Tangguhkan' })).toBeVisible()

    await page.getByRole('tab', { name: 'Aktivitas' }).click()
    await expect(page).toHaveURL(/tab=aktivitas/)
    const panel = page.getByRole('tabpanel')
    await expect(
      panel.locator('table').or(panel.getByText('Belum ada aktivitas tercatat untuk tenant ini.')),
    ).toBeVisible()
    await expect(panel.getByText('Gagal memuat')).toHaveCount(0)
  })

  test('staf Support hanya melihat 4 tab tanpa tombol Tangguhkan', async ({ page }) => {
    await login(page, 'staf.support@zyad.test')
    const url = await openFirstCustomerTenant(page)

    await expect(page.getByRole('tab')).toHaveText(SUPPORT_TABS)
    await expect(page.getByRole('button', { name: 'Tangguhkan' })).toHaveCount(0)

    // Tautan lama ke tab super admin jatuh kembali ke Ringkasan.
    await page.goto(`${url}?tab=storage`)
    await expect(page.getByRole('tab', { name: 'Ringkasan' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  test('staf Sales tidak bisa membuka detail tenant', async ({ page, browser }) => {
    await login(page, ADMIN_EMAIL)
    const url = await openFirstCustomerTenant(page)

    // Konteks terpisah: sesi login disimpan di localStorage, bukan hanya cookie.
    const salesContext = await browser.newContext()
    const salesPage = await salesContext.newPage()
    await login(salesPage, 'staf.sales@zyad.test')
    await salesPage.goto(url)
    await expect(salesPage).toHaveURL(/\/forbidden/)
    await salesContext.close()
  })
})
