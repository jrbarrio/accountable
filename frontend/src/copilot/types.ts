/** What the chat's stream says as a question is answered. One JSON object per line. */
export type StreamEvent =
  | { type: 'tool'; name: string; arguments: string }
  | { type: 'tool_result'; name: string; ok: boolean }
  | { type: 'text'; text: string }
  | { type: 'proposal'; changes: ProposedChange[] }
  | { type: 'error'; message: string; retry: boolean }
  | { type: 'done' }

/** A change on a card: its words, written by the server, and the data that applies it */
export type ProposedChange = { words: string; change: Record<string, unknown> }

export type ChangeResult = { status: 'applied' | 'refused' | 'not_tried'; detail: string | null }

export type ToolStatus = 'running' | 'done' | 'failed' | 'stopped'

export type CardState = 'waiting' | 'working' | 'cancelled' | 'done'

/** One thing in the conversation, in the order it happened */
export type Entry = { id: number } & (
  | { kind: 'user'; text: string }
  | { kind: 'answer'; text: string }
  | { kind: 'tool'; name: string; arguments: string; status: ToolStatus }
  | { kind: 'error'; message: string; retry: boolean }
  | { kind: 'card'; lines: ProposedChange[]; state: CardState; results: ChangeResult[] }
)

/** What the server takes as the conversation so far */
export type Message = { role: 'user' | 'assistant'; content: string }

export const MOST_CHARACTERS = 2000
export const MOST_MESSAGES = 20
