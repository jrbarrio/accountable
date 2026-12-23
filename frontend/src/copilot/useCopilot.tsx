import { useQueryClient } from '@tanstack/react-query'
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'

import { api, ApiError } from '../shared/client'
import { messagesFor, withEvent, withToolsEnded, withWaitingCardsCancelled, type NewEntry } from './conversation'
import { chat } from './stream'
import type { ChangeResult, Entry } from './types'

const UNREACHABLE = "Couldn't reach Accountable. Check your connection, then try again."

type Copilot = {
  open: boolean
  toggle: () => void
  close: () => void
  /** The top bar's button, which the focus goes back to when the panel closes */
  button: RefObject<HTMLButtonElement | null>
  entries: Entry[]
  /** A question is being answered */
  working: boolean
  send: (text: string) => void
  /** Asks the last question again, after a failure */
  retry: () => void
  stop: () => void
  startAgain: () => void
  confirm: (cardId: number) => Promise<void>
  cancel: (cardId: number) => void
}

const CopilotContext = createContext<Copilot | null>(null)

export function useCopilot(): Copilot {
  const copilot = useContext(CopilotContext)
  if (!copilot) throw new Error('useCopilot needs a CopilotProvider around it')
  return copilot
}

/** The Copilot's panel and its conversation. Kept only while the page is, and cleared on signing out. */
export function CopilotProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [entries, setEntries] = useState<Entry[]>([])
  const [working, setWorking] = useState(false)
  const queryClient = useQueryClient()
  const button = useRef<HTMLButtonElement>(null)
  const latest = useRef(entries)
  const asking = useRef<AbortController | null>(null)
  const count = useRef(0)

  const change = useCallback((next: (current: Entry[]) => Entry[]) => {
    latest.current = next(latest.current)
    setEntries(latest.current)
  }, [])
  const add = useCallback(
    (entry: NewEntry) => change((current) => [...current, { ...entry, id: ++count.current } as Entry]),
    [change],
  )

  const ask = useCallback(async () => {
    const controller = new AbortController()
    asking.current = controller
    setWorking(true)
    try {
      let finished = false
      for await (const event of chat(messagesFor(latest.current), controller.signal)) {
        finished = finished || event.type === 'done'
        change((current) => withEvent(current, event, ++count.current))
      }
      // The stream ended without saying so: the connection was lost part way
      if (!finished) add({ kind: 'error', message: UNREACHABLE, retry: true })
    } catch (error) {
      if (!controller.signal.aborted) add({ kind: 'error', message: errorSentence(error), retry: true })
    } finally {
      // A stream that broke off leaves tools that will never finish
      change((current) => withToolsEnded(current, controller.signal.aborted ? 'stopped' : 'failed'))
      if (asking.current === controller) setWorking(false)
    }
  }, [add, change])

  const send = useCallback(
    (text: string) => {
      change(withWaitingCardsCancelled)
      add({ kind: 'user', text })
      void ask()
    },
    [add, ask, change],
  )

  const retry = useCallback(() => {
    change((current) => (current.at(-1)?.kind === 'error' ? current.slice(0, -1) : current))
    void ask()
  }, [ask, change])

  const stop = useCallback(() => asking.current?.abort(), [])

  const startAgain = useCallback(() => {
    asking.current?.abort()
    setWorking(false)
    change(() => [])
  }, [change])

  const setCard = useCallback(
    (cardId: number, update: (entry: Extract<Entry, { kind: 'card' }>) => Entry) =>
      change((current) =>
        current.map((entry) => (entry.id === cardId && entry.kind === 'card' ? update(entry) : entry)),
      ),
    [change],
  )

  const confirm = useCallback(
    async (cardId: number) => {
      const card = latest.current.find((entry) => entry.id === cardId)
      if (card?.kind !== 'card' || card.state !== 'waiting') return
      setCard(cardId, (entry) => ({ ...entry, state: 'working' }))
      try {
        const { results } = await api<{ results: ChangeResult[] }>('/copilot/apply', 'POST', {
          changes: card.lines.map((line) => line.change),
        })
        setCard(cardId, (entry) => ({ ...entry, state: 'done', results }))
        await queryClient.invalidateQueries()
      } catch (error) {
        // Nothing was applied that the person was told of, so the card can be confirmed again
        setCard(cardId, (entry) => ({ ...entry, state: 'waiting' }))
        add({ kind: 'error', message: errorSentence(error), retry: false })
      }
    },
    [add, queryClient, setCard],
  )

  const cancel = useCallback(
    (cardId: number) =>
      setCard(cardId, (entry) => (entry.state === 'waiting' ? { ...entry, state: 'cancelled' } : entry)),
    [setCard],
  )

  const value = useMemo<Copilot>(
    () => ({
      open,
      toggle: () => setOpen((now) => !now),
      close: () => {
        setOpen(false)
        button.current?.focus()
      },
      button,
      entries,
      working,
      send,
      retry,
      stop,
      startAgain,
      confirm,
      cancel,
    }),
    [open, entries, working, send, retry, stop, startAgain, confirm, cancel],
  )
  return <CopilotContext.Provider value={value}>{children}</CopilotContext.Provider>
}

function errorSentence(error: unknown) {
  return error instanceof ApiError ? error.message : UNREACHABLE
}
