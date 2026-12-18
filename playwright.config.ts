import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 65000,
  workers: 1,
  use: {
    browserName: 'chromium',
    channel: process.platform === 'win32' ? 'chrome' : undefined,
    baseURL: process.env.LIVE_URL || 'http://127.0.0.1:4181/ring-resonance/',
    viewport: { width: 1366, height: 768 },
  },
  webServer: process.env.LIVE_URL
    ? undefined
    : {
        command: 'npm run preview -- --port 4181 --host 127.0.0.1',
        url: 'http://127.0.0.1:4181/ring-resonance/',
        reuseExistingServer: !process.env.CI,
      },
})
