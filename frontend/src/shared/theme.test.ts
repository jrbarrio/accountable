import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, test, vi } from 'vitest'

/** The script in the head of index.html, which the browser runs before it draws the page */
const BEFORE_DRAWING = readFileSync(join(import.meta.dirname, '../../index.html'), 'utf8').match(
  /<script>([^]*?)<\/script>/,
)![1]

const mode = () => document.documentElement.dataset.mode
const saved = () => localStorage.getItem('accountable-mode')

/** A device whose light or dark setting a test can change */
let device: { matches: boolean; listeners: (() => void)[] }

function setDevice(dark: boolean) {
  device.matches = dark
  device.listeners.forEach((listener) => listener())
}

/** Loads the page as the browser does: the script in the head, then the app's own code */
async function openPage() {
  delete document.documentElement.dataset.mode
  delete document.documentElement.dataset.theme
  new Function(BEFORE_DRAWING)()
  device.listeners = []
  vi.resetModules()
  return import('./theme')
}

beforeEach(() => {
  device = { matches: false, listeners: [] }
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return device.matches
    },
    addEventListener: (_event: string, listener: () => void) => device.listeners.push(listener),
  }))
  localStorage.clear()
})

afterEach(() => vi.restoreAllMocks())

test('starts light, even on a device set to dark', async () => {
  device.matches = true

  const { chosenTheme } = await openPage()

  expect(chosenTheme()).toBe('light')
  expect(mode()).toBe('light')
})

test.each([
  ['light', true, 'light'],
  ['dark', false, 'dark'],
  ['system', false, 'light'],
  ['system', true, 'dark'],
  ['purple', true, 'light'],
])('a saved %s on a device set to dark: %s, opens in %s mode', async (choice, deviceDark, shown) => {
  localStorage.setItem('accountable-mode', choice)
  device.matches = deviceDark

  await openPage()

  expect(mode()).toBe(shown)
})

test('a choice applies at once, and is there when the page is next opened', async () => {
  const first = await openPage()
  first.chooseTheme('dark')
  expect(mode()).toBe('dark')
  expect(saved()).toBe('dark')

  const next = await openPage()
  expect(next.chosenTheme()).toBe('dark')
  expect(mode()).toBe('dark')
})

test('System follows the device as it changes', async () => {
  const { chooseTheme } = await openPage()

  chooseTheme('system')
  expect(mode()).toBe('light')
  setDevice(true)
  expect(mode()).toBe('dark')
  setDevice(false)
  expect(mode()).toBe('light')
  expect(saved()).toBe('system')
})

test('Light and Dark stay as chosen when the device changes', async () => {
  const { chooseTheme } = await openPage()

  chooseTheme('light')
  setDevice(true)
  expect(mode()).toBe('light')

  chooseTheme('dark')
  setDevice(false)
  expect(mode()).toBe('dark')
})

test('with storage blocked, it starts light and a choice still applies', async () => {
  const blocked = () => {
    throw new DOMException('Blocked', 'SecurityError')
  }
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)

  const { chooseTheme, chosenTheme } = await openPage()
  expect(mode()).toBe('light')

  chooseTheme('system')
  expect(chosenTheme()).toBe('system')
  setDevice(true)
  expect(mode()).toBe('dark')
})
