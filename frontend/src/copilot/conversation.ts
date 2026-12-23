import { MOST_CHARACTERS, MOST_MESSAGES, type Entry, type Message, type StreamEvent, type ToolStatus } from './types'

/** Entry without its number, which the conversation gives */
export type NewEntry = Entry extends infer E ? (E extends { id: number } ? Omit<E, 'id'> : never) : never

function lastIndex<T>(items: T[], matches: (item: T) => boolean) {
  for (let index = items.length - 1; index >= 0; index--) if (matches(items[index])) return index
  return -1
}

/** The latest tool of that name that was still running now has its result */
function finishTool(entries: Entry[], name: string, ok: boolean): Entry[] {
  const index = lastIndex(
    entries,
    (entry) => entry.kind === 'tool' && entry.name === name && entry.status === 'running',
  )
  if (index < 0) return entries
  return entries.map((entry, at) =>
    at === index && entry.kind === 'tool' ? { ...entry, status: ok ? 'done' : 'failed' } : entry,
  )
}

/** The conversation after one thing the server said. `id` is the number for a new entry. */
export function withEvent(entries: Entry[], event: StreamEvent, id: number): Entry[] {
  switch (event.type) {
    case 'tool':
      return [...entries, { id, kind: 'tool', name: event.name, arguments: event.arguments, status: 'running' }]
    case 'tool_result':
      return finishTool(entries, event.name, event.ok)
    case 'text':
      return event.text ? [...entries, { id, kind: 'answer', text: event.text }] : entries
    case 'proposal':
      return [...entries, { id, kind: 'card', lines: event.changes, state: 'waiting', results: [] }]
    case 'error':
      return [...entries, { id, kind: 'error', message: event.message, retry: event.retry }]
    case 'done':
      return entries
  }
}

/** Tools still going when the person stopped the question, or when it broke off, are over */
export function withToolsEnded(entries: Entry[], status: ToolStatus = 'stopped'): Entry[] {
  return entries.map((entry) => (entry.kind === 'tool' && entry.status === 'running' ? { ...entry, status } : entry))
}

/** Cards that waited for a Confirm are cancelled */
export function withWaitingCardsCancelled(entries: Entry[]): Entry[] {
  return entries.map((entry) =>
    entry.kind === 'card' && entry.state === 'waiting' ? { ...entry, state: 'cancelled' } : entry,
  )
}

/** What the server is sent: the last few things said, which are the person's messages and the answers */
export function messagesFor(entries: Entry[]): Message[] {
  const said: Message[] = []
  for (const entry of entries) {
    if (entry.kind === 'user') said.push({ role: 'user', content: entry.text })
    // Answers can be longer than a message may be
    if (entry.kind === 'answer') said.push({ role: 'assistant', content: entry.text.slice(0, MOST_CHARACTERS) })
  }
  return said.slice(-MOST_MESSAGES)
}
