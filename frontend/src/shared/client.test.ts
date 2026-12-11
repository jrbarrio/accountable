import { describe, expect, test, vi } from 'vitest'

import { auth, fakeApi, lostConnection, refusal, signedOut, TOKEN } from '../test-utils'
import { api, ApiError } from './client'

describe('talking to the backend', () => {
  test('gets JSON', async () => {
    fakeApi({ 'GET /things': [{ id: 1 }] })
    expect(await api('/things')).toEqual([{ id: 1 }])
  })

  test('sends the sign-in and the time zone with every request, and a body as JSON', async () => {
    const fetch = vi.fn(async () => Response.json({ id: 2 }))
    vi.stubGlobal('fetch', fetch)
    const sent = { Authorization: `Bearer ${TOKEN}`, 'X-Time-Zone': 'America/Los_Angeles' }

    await api('/things')
    await api('/things', 'POST', { name: 'x' })

    expect(fetch).toHaveBeenNthCalledWith(1, '/api/things', { method: 'GET', headers: sent, body: undefined })
    expect(fetch).toHaveBeenNthCalledWith(2, '/api/things', {
      method: 'POST',
      headers: { ...sent, 'Content-Type': 'application/json' },
      body: '{"name":"x"}',
    })
  })

  test('with nobody signed in, no sign-in is sent', async () => {
    signedOut()
    const fetch = vi.fn(async () => Response.json([]))
    vi.stubGlobal('fetch', fetch)

    await api('/things')

    expect(fetch).toHaveBeenCalledWith('/api/things', {
      method: 'GET',
      headers: { 'X-Time-Zone': 'America/Los_Angeles' },
      body: undefined,
    })
  })

  test('a reply with no content gives nothing back', async () => {
    fakeApi({ 'DELETE /things/1': undefined })
    expect(await api('/things/1', 'DELETE')).toBeUndefined()
  })
})

describe('when it goes wrong', () => {
  const failure = async (path: string) => {
    const error = await api(path).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    return error as ApiError
  }

  test('says what the backend said, and the status', async () => {
    fakeApi({ 'GET /a': refusal(409, 'Northwind has 2 deals.') })
    expect(await failure('/a')).toMatchObject({ status: 409, message: 'Northwind has 2 deals.' })
  })

  test('input it refused with a list of problems gets a plain sentence', async () => {
    fakeApi({
      'GET /a': Response.json({ detail: [{ loc: ['body', 'name'], msg: 'Field required' }] }, { status: 422 }),
    })
    expect(await failure('/a')).toMatchObject({ status: 422, message: 'Check the values and try again.' })
  })

  test('a failure with no explanation gets a plain sentence too', async () => {
    fakeApi({ 'GET /a': new Response('<html>Oops</html>', { status: 500 }) })
    expect(await failure('/a')).toMatchObject({ status: 500, message: 'Something went wrong. Try again.' })
  })

  const UNREACHABLE = "Couldn't reach Accountable. Check your connection, then try again."

  test('when it cannot be reached, says to check the connection', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })
    expect(await failure('/a')).toMatchObject({ status: 0, message: UNREACHABLE })
  })

  test('a refused sign-in is ended, in this browser only', async () => {
    fakeApi({ 'GET /a': refusal(401, 'Sign in to continue.') })
    expect(await failure('/a')).toMatchObject({ status: 401 })
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  test('a sign-in that cannot be renewed for want of a connection is kept, and nothing is sent', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: lostConnection() })
    const { calls } = fakeApi({})

    expect(await failure('/a')).toMatchObject({ status: 0, message: UNREACHABLE })

    expect(calls).toEqual([])
    expect(auth.signOut).not.toHaveBeenCalled()
  })
})
