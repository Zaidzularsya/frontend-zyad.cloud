import { expect, test, type Page } from '@playwright/test'

// E2E per peran staf platform terhadap stack LOKAL (http://zyad.localhost). Jalankan dengan:
//   E2E_NO_WEBSERVER=1 E2E_STAFF_PASSWORD=<password dev lokal> npx playwright test tests/e2e/platform-console-roles.spec.ts
// Daftar grup di bawah di-hardcode (spec Playwright tidak memuat alias '@/' maupun lucide), diturunkan
// dari platformMenuGroups (src/config/menu.ts) disaring permission seed migration 000203
// (src/config/__fixtures__/platform-role-permissions.ts). Perbarui bila menu/permission berubah.
const BASE = 'http://zyad.localhost'
const PASSWORD = process.env.E2E_STAFF_PASSWORD ?? ''

const roles = [
  { email: 'staf.support@zyad.test', label: 'Support', groups: ['Operasional'] },
  { email: 'staf.sales@zyad.test', label: 'Sales', groups: ['Produk & Paket', 'Penjualan'] },
  { email: 'staf.finance@zyad.test', label: 'Finance', groups: ['Penjualan', 'Keuangan'] },
  { email: 'staf.marketing@zyad.test', label: 'Marketing', groups: ['Situs Zyad'] },
]

test.describe('Konsol platform per peran staf', () => {
  test.skip(!PASSWORD, 'E2E_STAFF_PASSWORD kosong')
  test.use({ baseURL: BASE })

  test.beforeEach(({ browserName }, testInfo) => {
    void browserName
    // Sidebar desktop; layout mobile (drawer) diperiksa manual.
    test.skip(testInfo.project.name !== 'chromium', 'hanya viewport desktop')
  })

  async function login(page: Page, email: string) {
    await page.goto(`${BASE}/auth/login`)
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Masuk' }).click()
    await page.waitForURL(/\/platform\//)
  }

  async function expectNoErrorText(page: Page) {
    await page.waitForLoadState('networkidle')
    await expect(page.getByText('Gagal memuat')).toHaveCount(0)
    await expect(page.getByText('Akses tidak tersedia')).toHaveCount(0)
    await expect(page).not.toHaveURL(/\/forbidden/)
  }

  for (const role of roles) {
    test(`${role.label}: grup sidebar sesuai dan satu halaman per grup terbuka`, async ({
      page,
    }) => {
      await login(page, role.email)
      await expectNoErrorText(page)

      const nav = page.locator('nav')
      await expect(nav.locator('section > button')).toHaveText(role.groups)

      for (const group of role.groups) {
        const section = nav.locator('section').filter({
          has: page.locator('button', { hasText: group }),
        })
        const toggle = section.locator('button').first()
        if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
        const link = section.locator('a').first()
        await expect(link).toBeVisible()
        await link.click()
        await expect(page).toHaveURL(/\/platform\//)
        await expectNoErrorText(page)
      }
    })
  }

  test('Sales membuka /platform/finance mendapat halaman akses ditolak', async ({ page }) => {
    await login(page, 'staf.sales@zyad.test')
    await page.goto(`${BASE}/platform/finance`)
    await expect(page).toHaveURL(/\/forbidden/)
    // Judul route "Akses Ditolak" (document.title); heading halaman: "Akses tidak tersedia".
    await expect(page.getByRole('heading', { name: 'Akses tidak tersedia' })).toBeVisible()
  })
})
