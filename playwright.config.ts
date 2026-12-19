import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  // E2E_NO_WEBSERVER=1: lewati build+preview (mis. spec yang menargetkan stack lokal http://zyad.localhost).
  webServer: process.env.E2E_NO_WEBSERVER
    ? undefined
    : {
        command: 'npm run build && npm run preview -- --host 127.0.0.1',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: !process.env.CI,
        // Dummy id so the tenant checkout page renders its (stubbed) Google button; no real Google call.
        env: { VITE_GOOGLE_CLIENT_ID: 'e2e-google-client-id' },
      },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
})
