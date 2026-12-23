import { supabase, unreachable } from './supabase'

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const UNREACHABLE = "Couldn't reach Accountable. Check your connection, then try again."

/** The signed-in person's token, renewed first if it has run out */
async function accessToken() {
  const { data, error } = await supabase.auth.getSession()
  // Still signed in: it can be renewed once there is a connection again
  if (unreachable(error)) throw new ApiError(0, UNREACHABLE)
  return data.session?.access_token
}

function requestHeaders(token: string | undefined, body: unknown) {
  // The backend works "today" out from this
  const headers: Record<string, string> = { 'X-Time-Zone': Intl.DateTimeFormat().resolvedOptions().timeZone }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return headers
}

/** Sends a request to the backend and gives its response, or throws an ApiError with a sentence to show. */
export async function send(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<Response> {
  const headers = requestHeaders(await accessToken(), body)
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    // Stopped on purpose: the caller knows, and nothing went wrong
    if (signal?.aborted) throw error
    throw new ApiError(0, UNREACHABLE)
  }
  if (!response.ok) {
    // A refused sign-in is over, which brings back the sign-in screen
    if (response.status === 401) void supabase.auth.signOut({ scope: 'local' })
    const detail = await response.json().then(
      (data) => data?.detail,
      () => undefined,
    )
    const fallback = response.status === 422 ? 'Check the values and try again.' : 'Something went wrong. Try again.'
    throw new ApiError(response.status, typeof detail === 'string' ? detail : fallback)
  }
  return response
}

/** Calls the backend and returns its JSON, or throws an ApiError with a sentence to show. */
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await send(path, method, body)
  return response.status === 204 ? (undefined as T) : response.json()
}
