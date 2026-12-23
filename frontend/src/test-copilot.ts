// Shared by the Copilot's tests: what the chat's stream sends, as the backend would send it.
import type { StreamEvent } from './copilot/types'

const encoder = new TextEncoder()

/** The stream a chat gets, each event as a line, delivered in the given pieces if any */
export function streamOf(events: StreamEvent[], options: { pieces?: string[]; ends?: boolean } = {}) {
  const text = events.map((event) => `${JSON.stringify(event)}\n`).join('')
  const pieces = options.pieces ?? [text]
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const piece of pieces) controller.enqueue(encoder.encode(piece))
        controller.close()
      },
    }),
  )
}

/** A stream that says nothing more until its request is stopped, which ends it as a browser's would */
export function streamThatWaits(first: StreamEvent[], signal?: AbortSignal | null) {
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(first.map((event) => `${JSON.stringify(event)}\n`).join('')))
        signal?.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')))
      },
    }),
  )
}

export const answers = (text: string): StreamEvent[] => [{ type: 'text', text }, { type: 'done' }]
