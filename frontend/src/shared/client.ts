export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Calls the backend and returns its JSON, or throws an ApiError with a sentence to show. */
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, "Couldn't reach Accountable. Check that it's still running, then try again.")
  }
  if (!response.ok) {
    const detail = await response.json().then(
      (data) => data?.detail,
      () => undefined,
    )
    const fallback =
      response.status === 422 ? 'Check the values and try again.' : 'Something went wrong. Try again.'
    throw new ApiError(response.status, typeof detail === 'string' ? detail : fallback)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}
