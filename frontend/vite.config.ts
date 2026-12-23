import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The end-to-end tests set these, so they never talk to a running copy of the app.
const apiPort = process.env.API_PORT ?? '8000'
const webPort = Number(process.env.WEB_PORT ?? 5173)

/** The settings built into the app. The rest of .env holds secrets, and none of it may get in. */
const BUILT_IN = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']

/** Each from the environment, or else from .env at the repo root, as `define` replacements */
function supabaseSettings(mode: string) {
  // Unit tests never reach Supabase
  const madeUp = { SUPABASE_URL: 'http://supabase.test', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' }
  const file = join(import.meta.dirname, '../.env')
  const written = mode !== 'test' && existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
  const settings: Record<string, string | undefined> = mode === 'test' ? madeUp : { ...written, ...process.env }

  const missing = BUILT_IN.filter((name) => !settings[name])
  if (missing.length) throw new Error(`Set ${missing.join(' and ')} in .env or the environment.`)

  return Object.fromEntries(BUILT_IN.map((name) => [`import.meta.env.${name}`, JSON.stringify(settings[name])]))
}

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: supabaseSettings(mode),
  // The tests' server gets its own cache, so it can run while the app is open.
  cacheDir: process.env.VITE_CACHE_DIR,
  server: {
    port: webPort,
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${apiPort}` },
    // The app asks only its own address. By default Vite also lets any other localhost page in.
    cors: false,
    // Only the frontend and its libraries. By default Vite serves the whole repo, database included.
    fs: { allow: ['.', '../node_modules'] },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
    // West of UTC, where reading a plain date as UTC would show the day before.
    env: { TZ: 'America/Los_Angeles' },
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // The tests and what only they use
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/test-setup.ts',
        'src/test-supabase.ts',
        'src/test-utils.tsx',
        'src/test-copilot.ts',
      ],
      reporter: ['text', 'text-summary'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
}))
