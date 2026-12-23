import { tmpdir } from 'node:os'
import path from 'node:path'

import { defineConfig } from '@playwright/test'

import type { Options } from './fixtures'
import { ADA, API_PORT, MARCO, MODEL_STAND_IN_PORT, SETTINGS, STAND_IN_PORT } from './settings'

export default defineConfig<Options>({
  testDir: '.',
  // Traces hold the stand-in's tokens, and a killed run leaves them unzipped. Outside the repo, they
  // can't fail its secrets check.
  outputDir: path.join(tmpdir(), 'accountable-test-results'),
  // One database, so one test at a time.
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${API_PORT}`,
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
      command: 'node supabase-stand-in.mjs',
      url: `${SETTINGS.SUPABASE_URL}/auth/v1/.well-known/jwks.json`,
      env: {
        STAND_IN_PORT,
        SUPABASE_PUBLISHABLE_KEY: SETTINGS.SUPABASE_PUBLISHABLE_KEY,
        STAND_IN_ACCOUNTS: JSON.stringify([ADA, MARCO]),
      },
      reuseExistingServer: false,
    },
    {
      command: 'node model-stand-in.mjs',
      url: `http://127.0.0.1:${MODEL_STAND_IN_PORT}/__requests`,
      env: { MODEL_STAND_IN_PORT },
      reuseExistingServer: false,
    },
    {
      command: 'node start-backend.mjs',
      url: `http://127.0.0.1:${API_PORT}/`,
      env: { ...SETTINGS, API_PORT },
      reuseExistingServer: false,
      // It builds the frontend first
      timeout: 120_000,
    },
  ],
})
