// `npm run dev:test`: Accountable on a temporary database, signed in against the stand-in for
// Supabase. It touches neither the real database nor Supabase, whatever .env says.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import concurrently from 'concurrently'

import { startStandIn } from './supabase-stand-in.mjs'

// Ports of its own, so it can run beside `npm run dev` and the tests
const WEB_PORT = '5373'
const API_PORT = '8373'
const STAND_IN_PORT = 8374
const ACCOUNT = { email: 'casey.hart@acme.example', password: 'casey-password' }

const data = mkdtempSync(path.join(tmpdir(), 'accountable-dev-test-'))
const env = {
  DATABASE_URL: `sqlite:///${path.join(data, 'accountable.db')}`,
  SUPABASE_URL: `http://127.0.0.1:${STAND_IN_PORT}`,
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_stand_in',
  API_PORT,
  WEB_PORT,
  VITE_CACHE_DIR: 'node_modules/.vite-dev-test',
}

const standIn = await startStandIn({
  port: STAND_IN_PORT,
  publishableKey: env.SUPABASE_PUBLISHABLE_KEY,
  accounts: [ACCOUNT],
})
console.log(`Open http://localhost:${WEB_PORT} and sign in as ${ACCOUNT.email}, password ${ACCOUNT.password}`)

const api = `uv run --offline uvicorn app.main:create_app --factory --reload --reload-dir backend --port ${API_PORT}`
const { result } = concurrently(
  [
    { name: 'api', command: api, env },
    { name: 'web', command: 'npm run dev --workspace frontend', env },
  ],
  { cwd: path.join(import.meta.dirname, '..'), prefix: 'name', killOthersOn: ['success', 'failure'] },
)
// Stopping it ends the servers with an error, which is no news
await result.catch(() => {})

standIn.closeAllConnections()
standIn.close()
rmSync(data, { recursive: true, force: true })
