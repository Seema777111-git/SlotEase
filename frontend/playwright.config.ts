import { defineConfig, devices } from '@playwright/test'

// Runs against a running backend (:8000, start it with RATE_LIMIT_ENABLED=false) and frontend (:5173).
// Uses the installed Chrome. Demo data is reset before every run (e2e/global-setup.ts).
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  timeout: 30_000,
  workers: 1, // tests book real slots in a shared database
  use: { baseURL: 'http://localhost:5173', channel: 'chrome', trace: 'retain-on-failure' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
})
