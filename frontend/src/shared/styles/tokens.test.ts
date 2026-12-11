import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from 'vitest'

const SRC = join(import.meta.dirname, '../..')

/** CSS's named colors */
const NAMES = `
  aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood
  cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
  darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
  darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue
  firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew
  hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
  lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue
  mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred
  midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
  palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple
  rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
  slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white
  whitesmoke yellow yellowgreen
`
  .trim()
  .split(/\s+/)
  .join('|')

/** A name as a whole word, so `var(--grey)` and `white-space` don't count */
const NAME = `(?<![-\\w])(?:${NAMES})(?![-\\w])`

/** A hex or functional color */
const WRITTEN_OUT = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi

/** Where a named color counts. Anywhere else it is only a word, as in "Blue Harbor". */
const IN_CSS = [
  // The value of a declaration, but not a selector
  new RegExp(`[\\w-]+:[^;{}]*${NAME}[^;{}]*(?=[;}])`, 'gi'),
]
/** What gives a string away as CSS: a length, a gradient or a shadow */
const CSS_SIGN = `\\d(?:px|r?em)\\b|gradient\\(|shadow\\(`

const IN_SCRIPT = [
  // A whole string
  new RegExp(`(['"\`])(?:${NAMES})\\1`, 'gi'),
  // A string of CSS, such as '1px solid red'
  new RegExp(`(['"\`])(?=[^'"\`\\n]*(?:${CSS_SIGN}))[^'"\`\\n]*${NAME}[^'"\`\\n]*\\1`, 'gi'),
  // A line with no width, such as 'solid red'
  new RegExp(`(['"\`])(?:solid|dashed|dotted) +(?:${NAMES})\\1`, 'gi'),
]

/** The colors a source file names, comments aside */
function colorsNamed(file: string, source: string): string[] {
  const code = source.replace(/\/\*[^]*?\*\/|(?<!:)\/\/.*/g, '')
  const patterns = [WRITTEN_OUT, ...(file.endsWith('.css') ? IN_CSS : IN_SCRIPT)]
  return patterns.flatMap((pattern) => code.match(pattern) ?? [])
}

test.each([
  ['a.css', 'a { color: crimson; }'],
  ['a.css', 'a {\n  box-shadow:\n    0 0 0 1px var(--edge),\n    0 8px 24px gold;\n}'],
  ['a.css', 'a { background: #fff }'],
  ['a.tsx', '<Bar fill="tomato" />'],
  ['a.tsx', "const style = { border: '1px solid red' }"],
  ['a.tsx', "const style = { border: 'red 1px solid' }"],
  ['a.tsx', "const style = { borderTop: 'solid red' }"],
  ['a.tsx', "const style = { background: 'linear-gradient(90deg, red, blue)' }"],
  ['a.ts', "const glow = 'drop-shadow(0 0 red)'"],
  ['a.ts', "const shade = 'rgb(7 59 76 / 18%)'"],
])('the color check catches a color in %s: %s', (file, source) => {
  expect(colorsNamed(file, source)).not.toEqual([])
})

test.each([
  ['a.css', 'p { white-space: nowrap; color: var(--grey); }'],
  ['a.css', '.red:hover { opacity: 0.6; }'],
  ['a.tsx', '// the red flag on a late deal'],
  ['a.tsx', "const name = 'Blue Harbor'"],
  ['a.tsx', '<p>Nothing in the black yet</p>'],
  ['a.tsx', "const note = 'A solid plan, and nothing in the red'"],
  ['a.ts', "const fill = 'var(--coral)'"],
])('the color check leaves words alone in %s: %s', (file, source) => {
  expect(colorsNamed(file, source)).toEqual([])
})

test('only tokens.css names colors, so every color has a value in each mode', () => {
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.(css|tsx?)$/.test(file) && !/\.test\.|tokens\.css$/.test(file),
  )
  const strays = files.flatMap((file) =>
    colorsNamed(file, readFileSync(join(SRC, file), 'utf8')).map((color) => `${file}: ${color}`),
  )

  expect(files.length).toBeGreaterThan(40)
  expect(strays).toEqual([])
})

const TOKENS = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8')

/** The custom properties set by one rule of tokens.css */
function declared(selector: string) {
  const rule = TOKENS.split(`\n${selector} {`)[1].split('\n}')[0]
  return Object.fromEntries([...rule.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]))
}

const dark = { ...declared(':root'), ...declared(":root[data-mode='dark']") }

/** A token's hex value in dark mode, following any `var()` */
function hex(token: string): string {
  const value = dark[`--${token}`]
  const other = value.match(/^var\(--([\w-]+)\)$/)
  return other ? hex(other[1]) : value
}

/** WCAG's contrast ratio, from 1 to 21 */
function contrast(one: string, two: string) {
  const luminance = (color: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => {
      const channel = parseInt(color.slice(at, at + 2), 16) / 255
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [low, high] = [luminance(one), luminance(two)].sort((a, b) => a - b)
  return (high + 0.05) / (low + 0.05)
}

/** Each text color with every background it sits on. White on Cerulean and Raspberry is the brand's exception. */
const PAIRS: [text: string, backgrounds: string[]][] = [
  ['ink', ['page', 'panel', 'stripe', 'grid', 'raspberry-tint', 'marigold-tint']],
  ['muted', ['page', 'panel', 'stripe', 'raspberry-tint', 'marigold-tint']],
  ['link', ['page', 'panel', 'stripe', 'raspberry-tint', 'marigold-tint']],
  ['raspberry-ink', ['panel', 'raspberry-tint']],
  ['axis', ['panel']],
  ['on-ink', ['ink']],
  ['midnight', ['sea', 'marigold', 'coral', 'grey']],
]

test('text in dark mode is at least 4.5:1 on every background it is used on', () => {
  const faint = PAIRS.flatMap(([text, backgrounds]) =>
    backgrounds
      .map((background) => ({ text, background, ratio: contrast(hex(text), hex(background)) }))
      .filter(({ ratio }) => !(ratio >= 4.5)),
  )

  expect(faint).toEqual([])
})
