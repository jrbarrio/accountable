import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js'

// Only sign-in is used. The data comes from Accountable's own API.
export const supabase = createClient(import.meta.env.SUPABASE_URL, import.meta.env.SUPABASE_PUBLISHABLE_KEY, {
  // There are no sign-in links, so nothing is ever read from the address
  auth: { detectSessionInUrl: false },
})

/** Whether Supabase couldn't be reached, which says nothing about whether the sign-in still stands */
export const unreachable = (error: unknown) => isAuthRetryableFetchError(error)
