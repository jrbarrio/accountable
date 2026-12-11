// Claude Code PreToolUse hook for the reviewer subagent: lets through only shell commands that read.
// Whatever it can't be sure of is blocked.
import { readFileSync } from 'node:fs'

const READERS = new Set(['cat', 'cd', 'echo', 'grep', 'head', 'ls', 'pwd', 'tail', 'wc'])
const GIT_READERS = new Set(
  'blame cat-file diff grep log ls-files ls-tree merge-base rev-list rev-parse show status'.split(' '),
)
/** git options that write a file or run another program */
const GIT_WRITES = ['--ext-diff', '--open-files-in-pager', '--output', '--textconv']
const FIND_WRITES = /^-(delete|exec|execdir|ok|okdir|fls|fprint|fprint0|fprintf)$/

// The pieces of a command line this hook understands. Anything else, such as a redirect to a file,
// $( ), backticks, a variable or { }, matches none of them.
const PIECE = new RegExp(
  [
    /(?<space>(?:[ \t]|\\\n)+)/,
    /(?<silenced>(?:2>&1|[12]?> ?\/dev\/null)(?=$|[\s;|&]))/,
    /(?<next>&&|\|\||[;|\n])/,
    /'(?<single>[^']*)'/,
    /"(?<double>(?:\\[^]|\$(?=["|)\s])|[^"\\$`])*)"/,
    /(?<bare>(?:\\[^\n]|\$(?=$|\s)|[^\s'"\\;&|<>(){}$`#])+)/,
  ]
    .map((piece) => piece.source)
    .join('|'),
  'y',
)

/**
 * The commands on the line, each as the words the shell would pass on, with quotes and backslashes
 * taken off. Null if any of the line isn't understood.
 */
function commandsIn(line) {
  const commands = [[]]
  let word = null
  const endWord = () => {
    if (word !== null) commands.at(-1).push(word)
    word = null
  }
  PIECE.lastIndex = 0
  while (PIECE.lastIndex < line.length) {
    const piece = PIECE.exec(line)?.groups
    if (!piece) return null
    const { single, double, bare, next } = piece
    const text = single ?? double?.replace(/\\([\\$"`])/g, '$1') ?? bare?.replace(/\\(.)/g, '$1')
    if (text !== undefined) word = (word ?? '') + text
    else endWord()
    if (next) commands.push([])
  }
  endWord()
  return commands
}

/** git also takes an option cut short, as in --outp */
function writes(arg) {
  const name = arg.split('=')[0]
  return name.startsWith('--') && name.length > 2 && GIT_WRITES.some((option) => option.startsWith(name))
}

function gitReads(args) {
  const [subcommand, ...rest] = args[0] === '--no-pager' ? args.slice(1) : args
  if (subcommand === 'branch') return rest.join(' ') === '--show-current'
  // git grep -O opens what it finds in a program
  if (subcommand === 'grep' && rest.some((arg) => /^-[^-]*O/.test(arg))) return false
  return GIT_READERS.has(subcommand) && !rest.some(writes)
}

function reads([program, ...args]) {
  if (program === undefined) return true
  if (program === 'git') return gitReads(args)
  if (program === 'find') return !args.some((arg) => FIND_WRITES.test(arg))
  return READERS.has(program)
}

function allows(payload) {
  try {
    return commandsIn(JSON.parse(payload).tool_input.command)?.every(reads) ?? false
  } catch {
    // Only exit code 2 blocks, so a crash here would let the command run
    return false
  }
}

if (!allows(readFileSync(0, 'utf8'))) {
  process.stderr.write(
    `Blocked: the reviewer only reads. Use git ${[...GIT_READERS].join(', ')}, or ${[...READERS, 'find'].join(', ')}, ` +
      'joined with |, && or ;. No redirects to a file, $( ), variables or braces outside quotes.',
  )
  process.exitCode = 2
}
