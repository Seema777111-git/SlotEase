import { defineConfig, devices } from '@playwright/test'

// Runs against a running backend (:8000) and frontend (:5173). Uses the installed Chrome.
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  workers: 1, // tests book real slots in a shared database
  use: { baseURL: 'http://localhost:5173', channel: 'chrome', trace: 'retain-on-failure' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome' } },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
})
