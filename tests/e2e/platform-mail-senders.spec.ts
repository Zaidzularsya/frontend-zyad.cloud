import { expect, test, type Page } from '@playwright/test'

// E2E pengaturan pengirim email platform terhadap stack LOKAL. Jalankan dengan:
//   E2E_NO_WEBSERVER=1 E2E_STAFF_PASSWORD=<password dev lokal> E2E_ADMIN_EMAIL=<email super admin lokal> \
//     npx playwright test tests/e2e/platform-mail-senders.spec.ts --project=chromium
// Prasyarat: tabel platform_mail_transports dan platform_mail_senders di DB lokal kosong (belum ada API hapus,
// jadi data uji dibersihkan manual lewat SQL sesudah tes). Host SMTP memakai domain .test yang tidak pernah
// resolve, sehingga tidak ada email yang benar-benar terkirim.
const BASE = process.env.E2E_BASE_URL ?? 'http://zyad.localhost'
const PASSWORD = process.env.E2E_STAFF_PASSWORD ?? ''
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? ''

async function login(page: Page, email: string) {
  await page.goto(`${BASE}/auth/login`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Masuk' }).click()
  await page.waitForURL(/\/platform\//)
}

test.describe('Email & Pengirim platform', () => {
  test.skip(!PASSWORD, 'E2E_STAFF_PASSWORD kosong')
  test.skip(!ADMIN_EMAIL, 'E2E_ADMIN_EMAIL kosong')
  test.describe.configure({ mode: 'serial' })

  test.beforeEach(({ browserName }, testInfo) => {
    void browserName
    test.skip(testInfo.project.name !== 'chromium', 'hanya viewport desktop')
  })

  test('super admin menambah server SMTP, menguji, lalu mengatur pengirim Tagihan', async ({
    page,
  }) => {
    await login(page, ADMIN_EMAIL)
    await page.goto(`${BASE}/platform/mail-senders`)

    await expect(
      page.getByText('Belum ada server SMTP. Email sistem memakai pengirim bawaan server.'),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Tambah server SMTP' }).click()
    const transportDialog = page.getByRole('dialog')
    await transportDialog.getByLabel('Nama').fill('SMTP uji E2E')
    await transportDialog.getByLabel('Host').fill('smtp.example.test')
    await transportDialog.getByLabel('Port').selectOption('465')
    await transportDialog.getByLabel('Keamanan').selectOption('ssl')
    await transportDialog.getByLabel('Username').fill('noreply@example.test')
    await transportDialog.getByLabel('Password').fill('rahasia-e2e')
    await transportDialog.getByRole('button', { name: 'Simpan' }).click()

    // Setelah simpan, modal uji terbuka dan fokus ada di input penerima.
    const testDialog = page.getByRole('dialog')
    await expect(testDialog.getByLabel('Kirim ke')).toBeFocused()
    await testDialog.getByLabel('Kirim ke').fill('penerima@example.test')
    await testDialog.getByRole('button', { name: 'Kirim' }).click()
    await expect(testDialog.getByText(/Gagal: Host SMTP tidak ditemukan/)).toBeVisible({
      timeout: 30_000,
    })
    await testDialog.getByRole('button', { name: 'Tutup', exact: true }).last().click()

    await expect(page.getByText(/Uji terakhir gagal/)).toBeVisible()

    await page.getByRole('button', { name: 'Atur pengirim Tagihan' }).click()
    const senderDialog = page.getByRole('dialog')
    await senderDialog.getByLabel('Nama pengirim').fill('Tagihan Zyad')
    await senderDialog.getByLabel('Email pengirim').fill('tagihan@example.test')
    await senderDialog.getByRole('button', { name: 'Simpan' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await expect(page.getByText('tagihan@example.test').first()).toBeVisible()
  })

  test('staf Sales membuka halaman pengirim mendapat akses ditolak', async ({ page }) => {
    await login(page, 'staf.sales@zyad.test')
    await page.goto(`${BASE}/platform/mail-senders`)
    await expect(page).toHaveURL(/\/forbidden/)
    await expect(page.getByRole('heading', { name: 'Akses tidak tersedia' })).toBeVisible()
  })
})
