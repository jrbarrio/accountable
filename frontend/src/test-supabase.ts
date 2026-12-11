// Stands in for shared/supabase in every unit test: no real client, and signed in unless a test says
// otherwise. test-setup.ts puts it in place.
import { vi } from 'vitest'

export const SIGNED_IN_AS = 'alex.morgan@acme.example'
export const TOKEN = 'test-token'

type Event = 'SIGNED_IN' | 'SIGNED_OUT' | 'TOKEN_REFRESHED'
type StandInSession = { access_token: string; user: { email: string } }
type Listener = (event: Event, session: StandInSession | null) => void
type SignInFailure = { code?: string; status?: number }

const sessionOf = (email: string): StandInSession => ({ access_token: TOKEN, user: { email } })

const listeners = new Set<Listener>()
let current: StandInSession | null = sessionOf(SIGNED_IN_AS)

/** What the real client does when a sign-in changes, whether here or in another tab */
export function authChange(event: Event, email: string | null = null) {
  current = email === null ? null : sessionOf(email)
  listeners.forEach((listener) => listener(event, current))
}

/** Start signed out */
export function signedOut() {
  current = null
}

/** The error a renewal gives with no connection */
export const lostConnection = () => Object.assign(new Error('Failed to fetch'), { name: 'AuthRetryableFetchError' })

export const auth = {
  getSession: vi.fn(async () => ({ data: { session: current }, error: null as Error | null })),
  onAuthStateChange: vi.fn((listener: Listener) => {
    listeners.add(listener)
    return { data: { subscription: { unsubscribe: () => void listeners.delete(listener) } } }
  }),
  signInWithPassword: vi.fn(async ({ email }: { email: string; password: string }) => {
    authChange('SIGNED_IN', email)
    return { error: null as SignInFailure | null }
  }),
  signOut: vi.fn(async () => {
    authChange('SIGNED_OUT')
    return { error: null }
  }),
}

export const supabase = { auth }

export const unreachable = (error: unknown) => error instanceof Error && error.name === 'AuthRetryableFetchError'

/** Signed in again, with nothing remembered from the test before */
export function resetSession() {
  listeners.clear()
  current = sessionOf(SIGNED_IN_AS)
  Object.values(auth).forEach((mock) => mock.mockReset())
  localStorage.clear()
}
