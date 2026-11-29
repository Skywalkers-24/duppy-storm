import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  retries: 1,
  outputDir: 'e2e-artifacts/results',
  use: { baseURL: 'http://127.0.0.1:4173', ...devices['Pixel 7'], serviceWorkers: 'allow', screenshot: 'only-on-failure' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
  },
})
