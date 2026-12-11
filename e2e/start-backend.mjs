// Builds the app and serves it from FastAPI, as Render does, on the tests' own database.
import { execSync, spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..')
const tmp = path.join(import.meta.dirname, 'tmp')

// Refuse to start rather than touch the team's database.
if (!process.env.DATABASE_URL?.startsWith(`sqlite:///${tmp}${path.sep}`)) {
  throw new Error(`DATABASE_URL must be a SQLite file inside ${tmp}`)
}

// The last run's test database, its backups and the built app.
rmSync(tmp, { recursive: true, force: true })

// The stand-in's address and key are built in, from this process's environment
execSync('npm run build --workspace frontend -- --outDir ../e2e/tmp/dist --emptyOutDir', {
  cwd: root,
  stdio: 'inherit',
})

const server = spawn(
  'uv',
  ['run', '--offline', 'uvicorn', 'app.main:create_app', '--factory', '--port', process.env.API_PORT],
  { cwd: root, stdio: 'inherit', env: { ...process.env, FRONTEND_DIST: path.join(tmp, 'dist') } },
)
server.on('exit', (code) => process.exit(code ?? 1))
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))
