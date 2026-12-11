import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from 'vitest'

const SRC = join(import.meta.dirname, '../..')

/** A hex or functional color, or a named one. `var(--grey)` and `white-space` are not colors. */
const COLOR =
  /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|(?<![-\w.])(white|black|red|green|blue|yellow|orange|purple|pink|gr[ae]y|silver|navy|teal)(?![-\w])/i

test('only tokens.css names colors, so every color has a value in each mode', () => {
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.(css|tsx?)$/.test(file) && !/\.test\.|tokens\.css$/.test(file),
  )
  const strays = files.flatMap((file) =>
    readFileSync(join(SRC, file), 'utf8')
      .split('\n')
      .flatMap((line, index) => (COLOR.test(line) ? [`${file}:${index + 1}: ${line.trim()}`] : [])),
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
