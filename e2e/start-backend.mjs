import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import path from 'node:path'

const tmp = path.join(import.meta.dirname, 'tmp')
const database = process.env.ACCOUNTABLE_DB

// Refuse to start rather than fall back to the real database.
if (!database?.startsWith(tmp + path.sep)) throw new Error(`ACCOUNTABLE_DB must be inside ${tmp}`)

// The last run's test database and its backups.
rmSync(tmp, { recursive: true, force: true })

const server = spawn(
  'uv',
  ['run', '--offline', 'uvicorn', 'app.main:create_app', '--factory', '--port', process.env.API_PORT],
  { cwd: path.join(import.meta.dirname, '..'), stdio: 'inherit' },
)
server.on('exit', (code) => process.exit(code ?? 1))
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))
