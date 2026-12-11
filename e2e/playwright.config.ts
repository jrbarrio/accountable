import { defineConfig } from '@playwright/test'

import type { Options } from './fixtures'
import { API_PORT, ROOT, TEST_DB, WEB_PORT } from './settings'

export default defineConfig<Options>({
  testDir: '.',
  outputDir: '../test-results',
  // One database, so one test at a time.
  workers: 1,
  // CI also writes the HTML report, which it uploads when a run fails
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: 'chrome',
    viewport: { width: 1280, height: 720 },
    trace: 'retain-on-failure',
  },
  projects: [
    // Goes first and without a reseed: the database is the one the backend made as it started
    { name: 'new database', grep: /@new-database/, use: { reseedFirst: false } },
    { name: 'app', grepInvert: /@new-database/, dependencies: ['new database'] },
  ],
  webServer: [
    {
      command: 'node start-backend.mjs',
      url: `http://127.0.0.1:${API_PORT}/openapi.json`,
      env: { ACCOUNTABLE_DB: TEST_DB, API_PORT },
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev --workspace frontend',
      cwd: ROOT,
      url: `http://localhost:${WEB_PORT}`,
      env: { API_PORT, WEB_PORT, VITE_CACHE_DIR: 'node_modules/.vite-e2e' },
      reuseExistingServer: false,
    },
  ],
})
