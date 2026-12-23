import { send } from '../shared/client'
import type { Message, StreamEvent } from './types'

/** The events of a question as they arrive, one for each line the server sends */
export async function* chat(messages: Message[], signal: AbortSignal): AsyncGenerator<StreamEvent> {
  const response = await send('/copilot/chat', 'POST', { messages }, signal)
  if (!response.body) return
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let unfinished = ''
  for (;;) {
    const { done, value } = await reader.read()
    unfinished += value ?? ''
    const lines = unfinished.split('\n')
    // The last piece may be half a line, so it waits for the rest
    unfinished = done ? '' : (lines.pop() ?? '')
    for (const line of lines) if (line.trim()) yield JSON.parse(line) as StreamEvent
    if (done) return
  }
}
