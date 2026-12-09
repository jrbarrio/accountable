import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The end-to-end tests set these, so they never talk to a running copy of the app.
const apiPort = process.env.API_PORT ?? '8000'
const webPort = Number(process.env.WEB_PORT ?? 5173)

export default defineConfig({
  plugins: [react()],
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
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test-setup.ts', 'src/test-utils.tsx'],
      reporter: ['text', 'text-summary'],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
})
