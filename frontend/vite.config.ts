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
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
    // West of UTC, where reading a plain date as UTC would show the day before.
    env: { TZ: 'America/Los_Angeles' },
  },
})
