import path from 'node:path'

// Ports, a database and a stand-in for Supabase of their own, so the tests never touch a running
// app, its data or Supabase.
export const API_PORT = '8100'
export const STAND_IN_PORT = '8110'
export const MODEL_STAND_IN_PORT = '8120'
export const ROOT = path.join(__dirname, '..')
export const TEST_DB = path.join(__dirname, 'tmp', 'accountable.db')

/** The app's settings for everything the tests start. Set here, they win over .env. */
export const SETTINGS = {
  DATABASE_URL: `sqlite:///${TEST_DB}`,
  SUPABASE_URL: `http://127.0.0.1:${STAND_IN_PORT}`,
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_stand_in',
  OPENROUTER_API_KEY: 'sk-or-stand-in-key',
  OPENROUTER_BASE_URL: `http://127.0.0.1:${MODEL_STAND_IN_PORT}/api/v1`,
}

/** Made-up people the stand-in can sign in */
export type Account = { email: string; password: string }
export const ADA: Account = { email: 'ada.fenwick@acme.example', password: 'ada-password' }
export const MARCO: Account = { email: 'marco.silva@acme.example', password: 'marco-password' }
