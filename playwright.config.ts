import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    acceptDownloads: true,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'unit', testMatch: '**/unit.spec.ts' },
    { name: 'chromium', testMatch: ['**/mymedia.spec.ts', '**/video.spec.ts', '**/resize.spec.ts'], use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', testMatch: ['**/mymedia.spec.ts', '**/video.spec.ts', '**/resize.spec.ts'], use: { ...devices['Desktop Safari'] } },
  ],
  webServer: {
    command: 'npm run build && node .output/server/index.mjs',
    env: { HOST: '127.0.0.1', PORT: '4173' },
    url: 'http://127.0.0.1:4173',
    timeout: 180_000,
    reuseExistingServer: false,
  },
})
