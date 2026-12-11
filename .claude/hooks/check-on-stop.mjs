// Claude Code Stop hook: runs the quick checks as a turn ends, and sends a failure back to be fixed.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Claude Code cuts hook output off at 10,000 characters, and the summaries come last
const OUTPUT_LIMIT = 8000

const { stop_hook_active: alreadyBlocked } = JSON.parse(readFileSync(0, 'utf8'))

// Block only once, so a failure that can't be fixed doesn't loop forever
if (!alreadyBlocked) {
  const check = spawnSync('npm run check:quick 2>&1', {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    shell: true,
    encoding: 'utf8',
    // No color codes. pytest reads any FORCE_COLOR, even 0, as turning color on
    env: { ...process.env, FORCE_COLOR: undefined, NO_COLOR: '1' },
    maxBuffer: 64 * 1024 * 1024,
  })
  if (check.status !== 0) block(check.stdout)
}

function block(output) {
  // An early failure can be cut from the output, so name every failed check first
  const failedChecks = output.match(/^npm run \S+ exited with code (?!0$).+$/gm) ?? []
  const report = ['npm run check:quick failed. Fix what it found.', ...failedChecks, '', output.slice(-OUTPUT_LIMIT)]
  process.stderr.write(report.join('\n'))
  process.exitCode = 2
}
