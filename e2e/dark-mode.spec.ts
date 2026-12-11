import { join } from 'node:path'

import type { Page } from '@playwright/test'

import { choose, expect, signIn, test } from './fixtures'
import { ROOT } from './settings'

const LIGHT = { page: 'rgb(240, 244, 245)', panel: 'rgb(255, 255, 255)' }
const DARK = { page: 'rgb(4, 35, 46)', panel: 'rgb(0, 0, 0)' }
const SEA_MIST = 'rgb(205, 216, 219)'
const MIDNIGHT = 'rgb(7, 59, 76)'
const GRID = 'rgb(20, 50, 61)'
/** The faint 1px line round what floats above the page */
const EDGE = /rgb\(30, 70, 83\) 0px 0px 0px 1px/

const menuButton = (page: Page) => page.getByRole('button', { name: 'Your menu' })
const themeChoice = (page: Page, name: string) => page.getByRole('menuitemradio', { name })
const searchBox = (page: Page) => page.getByRole('combobox', { name: 'Search organizations, contacts and deals' })
const signInButton = (page: Page) => page.getByRole('button', { name: 'Sign in' })

type Theme = 'Light' | 'Dark' | 'System'

/** Opens the menu, picks a theme and closes the menu again */
async function chooseTheme(page: Page, theme: Theme) {
  await menuButton(page).click()
  await themeChoice(page, theme).click()
  await expect(themeChoice(page, theme)).toBeChecked()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
}

async function signOut(page: Page) {
  await menuButton(page).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(signInButton(page)).toBeVisible()
}

/** The page color, and a panel's */
async function expectColors(page: Page, colors: typeof LIGHT) {
  await expect(page.locator('body')).toHaveCSS('background-color', colors.page)
  await expect(page.locator('.panel').first()).toHaveCSS('background-color', colors.panel)
}

/** Every follow-up tick is refused from now on, which shows a message */
async function refuseTicks(page: Page) {
  await page.route('**/api/activities/*/done', (route) =>
    route.fulfill({ status: 500, json: { detail: 'Could not save.' } }),
  )
}

/**
 * The text on the page that is under 4.5:1 against what is behind it. White on Cerulean or Raspberry is
 * the brand's exception, at 14px semibold or larger. Disabled controls and hidden text are left out.
 */
function faintText(page: Page) {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const paint = canvas.getContext('2d', { willReadFrequently: true })!
    /** What comes of painting these colors over one another, which the browser can do in any notation */
    const mixed = (...colors: string[]) => {
      paint.clearRect(0, 0, 1, 1)
      for (const color of colors) {
        paint.fillStyle = color
        paint.fillRect(0, 0, 1, 1)
      }
      return [...paint.getImageData(0, 0, 1, 1).data].slice(0, 3).join()
    }
    const luminance = (rgb: string) => {
      const [r, g, b] = rgb.split(',').map((value) => {
        const channel = Number(value) / 255
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const brand = (name: string) => mixed(getComputedStyle(document.documentElement).getPropertyValue(name))
    const exceptions = [brand('--cerulean'), brand('--raspberry')]

    const lineage = (element: Element): Element[] =>
      element.parentElement ? [...lineage(element.parentElement), element] : [element]

    /** What an element says, in what color, whether as text, a typed value or a placeholder */
    const wording = (element: Element) => {
      const style = getComputedStyle(element)
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        if (['checkbox', 'radio'].includes(element.type)) return
        if (element.value || element.type.startsWith('date')) return { text: element.value, color: style.color }
        const color = getComputedStyle(element, '::placeholder').color
        return element.placeholder ? { text: element.placeholder, color } : undefined
      }
      const own = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE)
      const text = own
        .map((node) => node.textContent)
        .join('')
        .trim()
      if (text) return { text, color: element instanceof SVGElement ? style.fill : style.color }
    }

    let read = 0
    const faint = [...document.body.querySelectorAll('*')].flatMap((element) => {
      if (element.closest('.visually-hidden, :disabled, [data-disabled], script, style, title')) return []
      const box = element.getBoundingClientRect()
      // Not drawn, or parked off the page as the charts do to measure text
      if (!element.getClientRects().length || box.bottom + scrollY <= 0 || box.right + scrollX <= 0) return []
      const chain = lineage(element).map((part) => getComputedStyle(part))
      if (chain.some((style) => style.opacity === '0') || chain.at(-1)!.visibility === 'hidden') return []
      const words = wording(element)
      if (!words) return []

      read++
      const backgrounds = chain.map((style) => style.backgroundColor)
      const behind = mixed(...backgrounds)
      const color = mixed(...backgrounds, words.color)
      const [low, high] = [luminance(color), luminance(behind)].sort((a, b) => a - b)
      const ratio = (high + 0.05) / (low + 0.05)
      const { fontSize, fontWeight } = chain.at(-1)!
      const excepted =
        color === '255,255,255' &&
        exceptions.includes(behind) &&
        parseFloat(fontSize) >= 14 &&
        Number(fontWeight) >= 600
      return ratio >= 4.5 || excepted ? [] : [`"${words.text.slice(0, 40)}" ${ratio.toFixed(2)}: ${color} on ${behind}`]
    })
    // An empty list must mean the text passed, not that none was found
    return read > 5 ? [...new Set(faint)] : [`only ${read} pieces of text were found`]
  })
}

test('starts light, and the menu turns the page and panels dark and back (R3)', async ({ page }) => {
  await page.goto('/')
  await expectColors(page, LIGHT)
  await menuButton(page).click()
  await expect(themeChoice(page, 'Light')).toBeChecked()
  await page.keyboard.press('Escape')

  await chooseTheme(page, 'Dark')
  await expectColors(page, DARK)

  await chooseTheme(page, 'Light')
  await expectColors(page, LIGHT)
})

test('each choice in the menu is still there, and ticked, after a reload (R3)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')

  for (const [theme, colors] of [
    ['Dark', DARK],
    ['Light', LIGHT],
    ['System', DARK],
  ] as const) {
    await chooseTheme(page, theme)
    await page.reload()
    await expectColors(page, colors)
    await menuButton(page).click()
    await expect(themeChoice(page, theme)).toBeChecked()
    await page.keyboard.press('Escape')
  }
})

test('System follows the device, as it is set and as it changes (R3)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expectColors(page, LIGHT) // Light is the default, whatever the device says

  await chooseTheme(page, 'System')
  await expectColors(page, DARK)
  await page.emulateMedia({ colorScheme: 'light' })
  await expectColors(page, LIGHT)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expectColors(page, DARK)
})

test('every screen has the menu and stays dark (R1, R3, R44)', async ({ page }) => {
  const dark = async () => {
    await expect(menuButton(page)).toHaveCSS('background-color', DARK.panel)
    await expect(page.locator('body')).toHaveCSS('background-color', DARK.page)
  }
  await page.goto('/')
  await chooseTheme(page, 'Dark')

  const sections = page.getByRole('navigation', { name: 'Sections' })
  for (const name of ['Organizations', 'Contacts', 'Deals', 'Pipeline', 'Dashboard']) {
    await sections.getByRole('link', { name }).click()
    await expect(sections.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    await dark()
  }

  await sections.getByRole('link', { name: 'Deals' }).click()
  await page.getByRole('link', { name: 'Annual support retainer' }).click()
  await expect(page.getByRole('heading', { name: 'Annual support retainer', level: 1 })).toBeVisible()
  await dark()

  await page.goto('/no/such/page')
  await expect(page.getByRole('heading', { name: "This page doesn't exist" })).toBeVisible()
  await dark()
})

for (const { theme, device, colors } of [
  { theme: 'Light', device: 'dark', colors: LIGHT },
  { theme: 'Dark', device: 'light', colors: DARK },
  { theme: 'System', device: 'dark', colors: DARK },
  { theme: 'System', device: 'light', colors: LIGHT },
] as const) {
  test(`${theme} on a device set to ${device} is right before the app runs (R3)`, async ({ page, expectedErrors }) => {
    expectedErrors.push(/Failed to load resource/)
    await page.emulateMedia({ colorScheme: device })
    await page.goto('/')
    await chooseTheme(page, theme)

    // The built app's script
    await page.route('**/assets/*.js', (route) => route.abort())
    await page.reload()

    await expect(page.locator('#root')).toBeEmpty()
    await expect(page.locator('body')).toHaveCSS('background-color', colors.page)
  })
}

test('the menu and search results follow the mode, with text at least 4.5:1 (R3, R44, R47)', async ({ page }) => {
  await page.goto('/')
  await expect(menuButton(page)).toHaveCSS('background-color', LIGHT.panel)
  await chooseTheme(page, 'Dark')

  await menuButton(page).click()
  const menu = page.getByRole('menu')
  await expect(menu).toHaveCSS('background-color', DARK.panel)
  await expect(menu).toHaveCSS('box-shadow', EDGE)
  await page.getByRole('menuitem', { name: 'Sign out' }).hover()
  expect.soft(await faintText(page), 'menu').toEqual([])
  await page.screenshot({ path: join(ROOT, 'test-results/screenshots/menu-dark.png') })
  await page.keyboard.press('Escape')

  await searchBox(page).fill('war')
  await expect(page.getByRole('option')).toHaveCount(3)
  const results = page.getByRole('listbox').locator('..')
  await expect(results).toHaveCSS('background-color', DARK.panel)
  await expect(results).toHaveCSS('box-shadow', EDGE)
  await page.getByRole('option').last().hover()
  expect.soft(await faintText(page), 'search results').toEqual([])
  await page.screenshot({ path: join(ROOT, 'test-results/screenshots/search-dark.png') })

  await searchBox(page).fill('zzz')
  await expect(page.getByText('No matches for “zzz”.')).toBeVisible()
  expect.soft(await faintText(page), 'no matches').toEqual([])
})

test('the sign-in screen follows the theme, and System follows the device there too (R3)', async ({
  page,
  expectedErrors,
}) => {
  expectedErrors.push(/status of 400/)
  await page.goto('/')
  await chooseTheme(page, 'System')
  await signOut(page)
  await expectColors(page, LIGHT)

  await page.emulateMedia({ colorScheme: 'dark' })
  await expectColors(page, DARK)
  await page.reload()
  await expect(signInButton(page)).toBeVisible()
  await expectColors(page, DARK)
  await page.evaluate(() => document.fonts.ready)
  expect.soft(await faintText(page), 'sign-in screen').toEqual([])
  await page.screenshot({ path: join(ROOT, 'test-results/screenshots/sign-in-dark.png') })

  // With a field's error and a refusal showing
  await signInButton(page).click()
  await expect(page.getByText('Enter your email.')).toBeVisible()
  expect.soft(await faintText(page), 'empty fields').toEqual([])
  await signIn(page, { email: 'ada.fenwick@acme.example', password: 'not-the-password' })
  await expect(page.getByRole('alert')).toBeVisible()
  expect.soft(await faintText(page), 'wrong password').toEqual([])
})

test('with storage blocked, it starts light and the menu still works (R3)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError')
      },
    })
  })
  await page.goto('/')
  // With no saved sign-in to read, the app asks for one
  await signIn(page)
  await expect(menuButton(page)).toBeVisible()
  await expectColors(page, LIGHT)

  await chooseTheme(page, 'Dark')
  await expectColors(page, DARK)
})

test('dialogs, pickers, chart tooltips and messages follow the mode (R3)', async ({ page, expectedErrors }) => {
  expectedErrors.push(/status of 500/)
  await page.goto('/')
  await chooseTheme(page, 'Dark')

  const revenue = page.getByRole('region', { name: 'Revenue won by month', exact: true })
  await revenue.locator('.recharts-area-dots circle').nth(8).hover()
  const tooltip = revenue.locator('.recharts-tooltip-wrapper > div')
  await expect(tooltip).toHaveCSS('background-color', DARK.panel)
  await expect(tooltip).toHaveCSS('box-shadow', EDGE)
  // The ring round the dot under the pointer
  await expect(revenue.locator('.recharts-active-dot circle')).toHaveCSS('stroke', DARK.panel)

  // The outline round the bar under the pointer
  const won = page.getByRole('region', { name: 'Deals won by month', exact: true })
  await won.locator('.recharts-bar-rectangle').nth(2).hover()
  await expect(won.locator('.recharts-tooltip-cursor')).toHaveCSS('stroke', GRID)

  await refuseTicks(page)
  await page.getByRole('region', { name: 'Overdue' }).getByRole('checkbox').first().click()
  const message = page.getByText('Could not save.', { exact: true }).locator('..')
  await expect(message).toHaveCSS('background-color', SEA_MIST)
  await expect(message).toHaveCSS('color', MIDNIGHT)

  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add deal' })
  await expect(dialog).toHaveCSS('background-color', DARK.panel)
  await expect(dialog).toHaveCSS('box-shadow', EDGE)
  await expect(dialog.getByLabel('Expected close')).toHaveCSS('color-scheme', 'dark')
  await dialog.getByRole('combobox', { name: 'Organization' }).click()
  const menu = page.getByRole('listbox').locator('..')
  await expect(menu).toHaveCSS('background-color', DARK.panel)
  await expect(menu).toHaveCSS('box-shadow', EDGE)
})

test('a dragged card has an edge, which sets it apart from the cards under it (R3)', async ({ page }) => {
  await page.goto('/pipeline')
  await chooseTheme(page, 'Dark')
  const card = page.getByRole('region', { name: 'New', exact: true }).locator('article').first()

  await card.focus()
  await page.keyboard.press('Space')
  await expect(card).toHaveCSS('position', 'fixed')
  await expect(card).toHaveCSS('box-shadow', EDGE)
  await page.keyboard.press('Escape')
})

test('all text on every screen is at least 4.5:1 in dark mode (R3)', async ({ page, api }) => {
  await page.goto('/')
  await chooseTheme(page, 'Dark')
  const id = async (kind: string, name: string) => {
    const records = await (await api.get(`/api/${kind}`)).json()
    return records.find((record: any) => record.name === name).id
  }
  const screens: [string, string][] = [
    ['/', 'Recent activity'],
    ['/organizations', '12 organizations'],
    [`/organizations/${await id('organizations', 'Juniper Health')}`, 'Add deal'],
    ['/contacts', '35 contacts'],
    [`/contacts/${await id('contacts', 'Priya Raman')}`, 'Log activity'],
    ['/deals', '45 deals'],
    [`/deals/${await id('deals', 'Brand refresh')}`, 'Log activity'],
    ['/pipeline', 'Where the open value sits'],
    ['/no/such/page', 'Go to the dashboard'],
  ]

  for (const [address, sign] of screens) {
    await page.goto(address)
    await expect(page.getByText(sign, { exact: true }).first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    expect.soft(await faintText(page), address).toEqual([])
  }
})

test('text in dialogs, pickers, tooltips and messages is at least 4.5:1 in dark mode (R3)', async ({
  page,
  expectedErrors,
}) => {
  expectedErrors.push(/status of 500/, /status of 409/)
  await page.goto('/')
  await chooseTheme(page, 'Dark')

  const won = page.getByRole('region', { name: 'Deals won by month', exact: true })
  await won.locator('.recharts-bar-rectangle').nth(8).hover()
  await expect(won.locator('.recharts-tooltip-wrapper')).toContainText('deal')
  expect.soft(await faintText(page), 'chart tooltip').toEqual([])

  // A message over a record page, with the follow-up chosen and then a dialog open
  await page.goto('/deals')
  await page.getByRole('link', { name: 'Brand refresh' }).click()
  await page.getByRole('button', { name: 'Tomorrow' }).click()
  await refuseTicks(page)
  await page.getByRole('checkbox', { name: 'Done: Send the revised quote' }).click()
  await expect(page.getByText('Could not save.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit deal' })
  await expect(edit).toHaveCSS('opacity', '1')
  await edit.getByRole('combobox', { name: 'Stage' }).click()
  await expect(page.getByRole('option', { name: 'Won' })).toBeVisible()
  expect.soft(await faintText(page), 'message, dialog and list').toEqual([])
  await page.keyboard.press('Escape')

  // Field errors, and a searchable list with its "Add" entry
  await edit.getByLabel('Name').fill('')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit.getByText('Enter a name.')).toBeVisible()
  await edit.getByRole('combobox', { name: 'Organization' }).click()
  await page.getByRole('option').first().hover()
  expect.soft(await faintText(page), 'field errors and picker').toEqual([])

  // The dialogs that list what is linked, and say why a save was refused
  await page.goto('/contacts')
  await page.getByRole('link', { name: 'Priya Raman' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('dialog', { name: "Can't delete yet" })).toHaveCSS('opacity', '1')
  expect.soft(await faintText(page), "can't delete").toEqual([])
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const contact = page.getByRole('dialog', { name: 'Edit contact' })
  await choose(contact, 'Organization', 'Foxglove Trust')
  await contact.getByRole('button', { name: 'Save' }).click()
  await expect(contact.getByRole('alert')).toBeVisible()
  expect.soft(await faintText(page), 'refused save').toEqual([])
})
