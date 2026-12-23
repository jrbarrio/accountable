// Stands in for OpenRouter in the browser tests and `npm run dev:test`, so no test calls a real model.
// It answers POST /api/v1/chat/completions from a queue of scripted replies, and has two more
// addresses for the tests: POST /__script to set the queue, and GET or DELETE /__requests for what
// the app has sent. With nothing queued it gives a short canned answer. It is never deployed.
import { createServer } from 'node:http'

const MONTH_QUESTION = /closing this month/i

const pad = (number) => String(number).padStart(2, '0')

/** First and last day of this month, written 2026-12-01 */
function thisMonth(now = new Date()) {
  const year = now.getFullYear()
  const month = now.getMonth()
  const last = new Date(year, month + 1, 0).getDate()
  return [`${year}-${pad(month + 1)}-01`, `${year}-${pad(month + 1)}-${pad(last)}`]
}

const toolCall = (name, args) => ({
  content: null,
  tool_calls: [{ id: 'call_0', type: 'function', function: { name, arguments: JSON.stringify(args) } }],
})

/** What it says when a test has set nothing: the one question `dev:test` is meant to answer */
function canned(messages) {
  const asked = messages.findLast((message) => message.role === 'user')?.content ?? ''
  const found = messages.findLast((message) => message.role === 'tool')
  if (MONTH_QUESTION.test(asked) && !found) {
    const [closing_from, closing_to] = thisMonth()
    return toolCall('list_deals', { closing_from, closing_to })
  }
  if (found) {
    const rows = JSON.parse(found.content).record_data?.rows ?? []
    const names = rows.map((deal) => deal.name)
    return { content: names.length ? `Closing this month: ${names.join(', ')}.` : 'No deals close this month.' }
  }
  return { content: "I'm a stand-in for the model, and I only know one question: which deals are closing this month." }
}

async function bodyOf(request) {
  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  const text = Buffer.concat(chunks).toString()
  return text ? JSON.parse(text) : {}
}

const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

/**
 * A reply in the queue is a message, or `{ status, body }` for a failure. `delay` holds it back, in
 * milliseconds, and a function is given what the app sent and gives one of these.
 */
export function startModelStandIn({ port }) {
  let script = []
  let requests = []

  const server = createServer(async (request, response) => {
    const send = (status, body) => {
      response.writeHead(status, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify(body))
    }
    const { pathname } = new URL(request.url, 'http://localhost')
    if (pathname === '/__requests') {
      const seen = requests
      if (request.method === 'DELETE') requests = []
      return send(200, seen)
    }
    if (pathname === '/__script') {
      script = await bodyOf(request)
      return send(200, {})
    }
    const body = await bodyOf(request)
    requests.push({ authorization: request.headers.authorization, body })
    const next = script.shift()
    await pause(next?.delay ?? 0)
    if (next?.status) return send(next.status, next.body ?? {})
    send(200, { choices: [{ message: next?.message ?? next ?? canned(body.messages) }] })
  })

  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => resolve(server))
  })
}

// Run by itself, as the browser tests do
if (import.meta.main) await startModelStandIn({ port: Number(process.env.MODEL_STAND_IN_PORT) })
