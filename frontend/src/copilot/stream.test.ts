import { describe, expect, test, vi } from 'vitest'

import { auth, fakeApi, lostConnection, refusal } from '../test-utils'
import { answers, streamOf } from '../test-copilot'
import { ApiError } from '../shared/client'
import { chat } from './stream'
import type { StreamEvent } from './types'

async function eventsOf(messages = [{ role: 'user' as const, content: 'Hi' }], signal = new AbortController().signal) {
  const found: StreamEvent[] = []
  for await (const event of chat(messages, signal)) found.push(event)
  return found
}

describe('reading the Copilot chat stream', () => {
  test('gives an event for each line, as they arrive', async () => {
    const events: StreamEvent[] = [
      { type: 'tool', name: 'list_deals', arguments: '{}' },
      { type: 'tool_result', name: 'list_deals', ok: true },
      ...answers('Done.'),
    ]
    const { sent } = fakeApi({ 'POST /copilot/chat': () => streamOf(events) })

    expect(await eventsOf()).toEqual(events)
    expect(sent('POST', '/copilot/chat')[0].body).toEqual({ messages: [{ role: 'user', content: 'Hi' }] })
  })

  test('puts together a line that arrives in two pieces', async () => {
    const line = JSON.stringify({ type: 'text', text: 'Hello there' })
    fakeApi({
      'POST /copilot/chat': () =>
        streamOf([], { pieces: [line.slice(0, 10), `${line.slice(10)}\n{"type":"do`, 'ne"}\n'] }),
    })

    expect(await eventsOf()).toEqual([{ type: 'text', text: 'Hello there' }, { type: 'done' }])
  })

  test('takes a last line with no newline after it', async () => {
    fakeApi({ 'POST /copilot/chat': () => streamOf([], { pieces: ['{"type":"done"}'] }) })

    expect(await eventsOf()).toEqual([{ type: 'done' }])
  })

  test('refuses with the backend’s own sentence, and a refused sign-in signs out', async () => {
    fakeApi({ 'POST /copilot/chat': () => refusal(401, 'Your sign-in has ended. Sign in again.') })

    await expect(eventsOf()).rejects.toMatchObject({ status: 401, message: 'Your sign-in has ended. Sign in again.' })
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  test('says it could not reach Accountable when the connection drops', async () => {
    vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('Failed to fetch')))

    await expect(eventsOf()).rejects.toThrow(ApiError)
    await expect(eventsOf()).rejects.toThrow("Couldn't reach Accountable")
  })

  test('is not an error when it is stopped on purpose', async () => {
    const stopped = new AbortController()
    vi.stubGlobal('fetch', async () => Promise.reject(new DOMException('Aborted', 'AbortError')))
    stopped.abort()

    await expect(eventsOf(undefined, stopped.signal)).rejects.toMatchObject({ name: 'AbortError' })
  })

  test('survives a renewal of the sign-in that cannot be made', async () => {
    auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: lostConnection() })
    fakeApi({})

    await expect(eventsOf()).rejects.toThrow("Couldn't reach Accountable")
  })
})
