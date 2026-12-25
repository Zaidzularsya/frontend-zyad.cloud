import { expect, test, type Page } from '@playwright/test'

// E2E Beranda konsol platform per peran terhadap stack LOKAL. Jalankan dengan:
//   E2E_NO_WEBSERVER=1 E2E_STAFF_PASSWORD=<password dev lokal> E2E_ADMIN_EMAIL=<email super admin lokal> \
//     E2E_BASE_URL=http://zyad.localhost:5177 npx playwright test tests/e2e/platform-dashboard.spec.ts --project=chromium
// Hanya membaca: tidak ada aksi yang mengubah data.
const BASE = process.env.E2E_BASE_URL ?? 'http://zyad.localhost'
const PASSWORD = process.env.E2E_STAFF_PASSWORD ?? ''
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? ''

async function login(page: Page, email: string) {
  await page.goto(`${BASE}/auth/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Masuk' }).click()
  await page.waitForURL(/\/platform\//)
  await page.goto(`${BASE}/platform/dashboard`)
  await expect(
    page.getByRole('heading', { level: 1, name: /^Selamat (pagi|siang|sore|malam), / }),
  ).toBeVisible()
}

const section = (page: Page, name: string) =>
  page.getByRole('heading', { level: 2, name, exact: true })

test.describe('Beranda konsol platform', () => {
  test.skip(!PASSWORD, 'E2E_STAFF_PASSWORD kosong')
  test.skip(!ADMIN_EMAIL, 'E2E_ADMIN_EMAIL kosong')

  test.beforeEach(({ browserName }, testInfo) => {
    void browserName
    test.skip(testInfo.project.name !== 'chromium', 'hanya viewport desktop')
  })

  test('super admin melihat semua bagian dan tautan Tenant aktif memakai filter', async ({
    page,
  }) => {
    await login(page, ADMIN_EMAIL)
    for (const name of ['Perlu tindakan', 'Operasional', 'Penjualan', 'Keuangan', 'Situs Zyad']) {
      await expect(section(page, name)).toBeVisible()
    }
    await expect(page.getByText(/^Gagal memuat/)).toHaveCount(0)

    await page.getByRole('link', { name: /^Tenant aktif: / }).click()
    await expect(page).toHaveURL(/\/platform\/tenants\?status=active$/)
  })

  test('Support: Operasional dan Perlu tindakan, tanpa Keuangan dan Penjualan', async ({
    page,
  }) => {
    await login(page, 'staf.support@zyad.test')
    await expect(section(page, 'Operasional')).toBeVisible()
    await expect(section(page, 'Perlu tindakan')).toBeVisible()
    await expect(section(page, 'Keuangan')).toHaveCount(0)
    await expect(section(page, 'Penjualan')).toHaveCount(0)
  })

  test('Marketing: hanya Situs Zyad, tanpa Perlu tindakan', async ({ page }) => {
    await login(page, 'staf.marketing@zyad.test')
    await expect(section(page, 'Situs Zyad')).toBeVisible()
    await expect(section(page, 'Perlu tindakan')).toHaveCount(0)
    await expect(section(page, 'Operasional')).toHaveCount(0)
  })

  test('Sales: Penjualan tampil, tanpa Operasional', async ({ page }) => {
    await login(page, 'staf.sales@zyad.test')
    await expect(section(page, 'Penjualan')).toBeVisible()
    await expect(section(page, 'Operasional')).toHaveCount(0)
  })
})
