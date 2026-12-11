// Claude Code PreToolUse hook: blocks any edit to .env, which holds this computer's secrets.
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'

// .env itself, but not .env.example or process.env
const NAMES_ENV_FILE = /(?<![\w.-])\.env(?![\w.-])/i

const { tool_input: input } = JSON.parse(readFileSync(0, 'utf8'))

if (touchesEnvFile(input)) {
  process.stderr.write('Blocked: only the user edits .env. Ask them to make the change themselves.')
  process.exitCode = 2
}

function touchesEnvFile({ command, file_path: filePath = '' }) {
  // A shell can write a file in too many ways to tell apart, so naming .env is enough
  if (command !== undefined) return NAMES_ENV_FILE.test(command)
  return basename(filePath).toLowerCase() === '.env'
}
