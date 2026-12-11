// Stands in for Supabase Auth in the browser tests and `npm run dev:test`: it signs in made-up
// accounts and publishes the key their tokens are signed with. It is never deployed.
import { generateKeyPairSync, randomUUID, sign, verify } from 'node:crypto'
import { createServer } from 'node:http'

const HOUR = 3600
/** From this version on, supabase-js reads an error's code from `code` */
const API_VERSION = '2024-01-01'

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

/** ES256 tokens and the public key that checks them */
function signer() {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: randomUUID(), alg: 'ES256', use: 'sig' }

  const signed = (claims) => {
    const body = `${encode({ alg: 'ES256', typ: 'JWT', kid: jwk.kid })}.${encode(claims)}`
    const signature = sign('sha256', Buffer.from(body), { key: privateKey, dsaEncoding: 'ieee-p1363' })
    return `${body}.${signature.toString('base64url')}`
  }

  /** The claims of a token this signed, or null */
  const claimsOf = (token = '') => {
    const [header, claims, signature = ''] = token.split('.')
    const genuine = verify(
      'sha256',
      Buffer.from(`${header}.${claims}`),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature, 'base64url'),
    )
    return genuine ? JSON.parse(Buffer.from(claims, 'base64url')) : null
  }

  return { jwk, signed, claimsOf }
}

function auth({ url, publishableKey, accounts }) {
  const { jwk, signed, claimsOf } = signer()
  const users = accounts.map((account) => ({ ...account, id: randomUUID() }))
  /** Each refresh token that can still be used, with whose sign-in it renews */
  const refreshTokens = new Map()

  function session(user, sessionId = randomUUID()) {
    const issued = Math.floor(Date.now() / 1000)
    const person = {
      id: user.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: user.email,
      is_anonymous: false,
    }
    const refreshToken = randomUUID()
    refreshTokens.set(refreshToken, { user, sessionId })
    return {
      access_token: signed({
        iss: `${url}/auth/v1`,
        aud: person.aud,
        role: person.role,
        sub: person.id,
        email: person.email,
        is_anonymous: person.is_anonymous,
        session_id: sessionId,
        iat: issued,
        exp: issued + HOUR,
      }),
      token_type: 'bearer',
      expires_in: HOUR,
      expires_at: issued + HOUR,
      refresh_token: refreshToken,
      user: { ...person, app_metadata: { provider: 'email' }, user_metadata: {} },
    }
  }

  const refused = (status, code, message) => [status, { code, message }]

  const grants = {
    password: ({ email, password }) => {
      const user = users.find((known) => known.email === email && known.password === password)
      return user ? [200, session(user)] : refused(400, 'invalid_credentials', 'Invalid login credentials')
    },
    // A refresh token works once, and its reply holds the next one
    refresh_token: ({ refresh_token: token }) => {
      const found = refreshTokens.get(token)
      if (!found) return refused(400, 'refresh_token_not_found', 'Invalid Refresh Token: Refresh Token Not Found')
      refreshTokens.delete(token)
      return [200, session(found.user, found.sessionId)]
    },
  }

  function signOut(token, scope) {
    const claims = claimsOf(token)
    if (!claims) return refused(403, 'bad_jwt', 'invalid JWT')
    for (const [refreshToken, { user, sessionId }] of refreshTokens) {
      const ends = scope === 'local' ? sessionId === claims.session_id : user.id === claims.sub
      if (ends) refreshTokens.delete(refreshToken)
    }
    return [204]
  }

  /** The status and body to answer a request with */
  return function answer(method, { pathname, searchParams }, headers, body) {
    const route = `${method} ${pathname}`
    // The published keys are public. Everything else needs the publishable key, as with Supabase
    if (route === 'GET /auth/v1/.well-known/jwks.json') return [200, { keys: [jwk] }]
    if (headers.apikey !== publishableKey) return refused(401, 'no_authorization', 'Invalid API key')
    if (route === 'GET /auth/v1/settings') {
      return [200, { disable_signup: true, external: { email: true, anonymous_users: false } }]
    }
    const grant = grants[searchParams.get('grant_type')]
    if (route === 'POST /auth/v1/token' && grant) return grant(body)
    if (route === 'POST /auth/v1/logout') {
      return signOut(headers.authorization?.replace(/^Bearer /, ''), searchParams.get('scope') ?? 'global')
    }
    return refused(404, 'not_found', 'Not found')
  }
}

/** The app is at another address, so the browser asks permission first */
const cors = (request) => ({
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': request.headers['access-control-request-headers'] ?? '',
  'Access-Control-Expose-Headers': 'X-Supabase-Api-Version',
})

async function bodyOf(request) {
  let text = ''
  for await (const chunk of request) text += chunk
  return text ? JSON.parse(text) : {}
}

/** Listens on this computer only. Resolves to the server once it is ready. */
export function startStandIn({ port, publishableKey, accounts }) {
  const url = `http://127.0.0.1:${port}`
  const answer = auth({ url, publishableKey, accounts })

  const server = createServer(async (request, response) => {
    if (request.method === 'OPTIONS') return response.writeHead(204, cors(request)).end()
    try {
      const address = new URL(request.url, url)
      const [status, reply] = answer(request.method, address, request.headers, await bodyOf(request))
      response.writeHead(status, {
        ...cors(request),
        'Content-Type': 'application/json',
        'X-Supabase-Api-Version': API_VERSION,
      })
      response.end(reply && JSON.stringify(reply))
    } catch (error) {
      console.error(error)
      response.writeHead(500, cors(request)).end()
    }
  })

  return new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => resolve(server))
  })
}

// Run by itself, as the browser tests do
if (import.meta.main) {
  const { STAND_IN_PORT, SUPABASE_PUBLISHABLE_KEY, STAND_IN_ACCOUNTS } = process.env
  await startStandIn({
    port: Number(STAND_IN_PORT),
    publishableKey: SUPABASE_PUBLISHABLE_KEY,
    accounts: JSON.parse(STAND_IN_ACCOUNTS),
  })
}
