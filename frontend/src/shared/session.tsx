import type { Session as SupabaseSession } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

import { supabase, unreachable } from './supabase'

type State = {
  /** `unreachable` is a saved sign-in that couldn't be renewed yet for want of a connection */
  status: 'loading' | 'signed-out' | 'signed-in' | 'unreachable'
  email: string
  /** Signed out without being asked to be */
  ended: boolean
}

type Session = State & {
  /** Signs out this browser, all its tabs, and no other */
  signOut: () => Promise<void>
}

const LOADING: State = { status: 'loading', email: '', ended: false }
const UNREACHABLE: State = { status: 'unreachable', email: '', ended: false }
const signedOut = (ended: boolean): State => ({ status: 'signed-out', email: '', ended })
const signedIn = (session: SupabaseSession): State => ({
  status: 'signed-in',
  email: session.user.email ?? '',
  ended: false,
})

/** Kept while the last sign-out was asked for, so that no tab calls it an ended sign-in */
const ASKED_TO_LEAVE = 'accountable-signed-out'

function rememberLeaving(leaving: boolean) {
  try {
    if (leaving) localStorage.setItem(ASKED_TO_LEAVE, 'yes')
    else localStorage.removeItem(ASKED_TO_LEAVE)
  } catch {
    // Storage is blocked, so only this tab knows
  }
}

function anotherTabLeft() {
  try {
    return localStorage.getItem(ASKED_TO_LEAVE) !== null
  } catch {
    return false
  }
}

const SessionContext = createContext<Session | null>(null)

/** Who is signed in, and signing out. */
export function useSession(): Session {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession needs a SessionProvider around it')
  return session
}

/** Follows Supabase's sign-in, and forgets what was loaded once it ends. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(LOADING)
  const leaving = useRef(false)
  const queryClient = useQueryClient()

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setState(signedOut(!leaving.current && !anotherTabLeft()))
      } else if (session) {
        if (event === 'SIGNED_IN') {
          leaving.current = false
          rememberLeaving(false)
        }
        setState(signedIn(session))
      }
    })
    // The events don't say why there is no sign-in at the start, so ask
    void supabase.auth.getSession().then(({ data, error }) => {
      setState((current) => {
        if (current.status !== 'loading') return current
        if (data.session) return signedIn(data.session)
        return unreachable(error) ? UNREACHABLE : signedOut(false)
      })
    })
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (state.status === 'signed-out') queryClient.clear()
  }, [state.status, queryClient])

  const signOut = async () => {
    leaving.current = true
    rememberLeaving(true)
    // Otherwise Supabase signs the person out of all their browsers
    await supabase.auth.signOut({ scope: 'local' })
  }

  return <SessionContext value={{ ...state, signOut }}>{children}</SessionContext>
}
