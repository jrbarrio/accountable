import { join } from 'node:path'

import type { APIRequestContext, Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { ROOT } from './settings'

const SIZES = [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
]

test('a long pasted link wraps inside the dashboard lists (R3)', async ({ page, api }) => {
  const link = `https://example.com/${'proposal'.repeat(20)}`
  await api.post('/api/activities', {
    data: {
      type: 'email',
      description: link,
      happened_at: new Date().toISOString(),
      follow_up_date: new Date().toLocaleDateString('en-CA'), // today, as 2026-12-08
      contact_id: 1,
    },
  })
  await page.goto('/')

  // Once among today's follow-ups and once in recent activity
  const shown = page.getByText(link, { exact: true })
  await expect(shown).toHaveCount(2)
  for (const text of await shown.all()) {
    expect(await text.evaluate((p) => p.scrollWidth - p.clientWidth)).toBeLessThanOrEqual(0)
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0)
})

test('a long pasted link leaves the delete button inside "Can\'t delete yet" (R3, R18)', async ({ page, api }) => {
  const link = `https://example.com/${'proposal'.repeat(20)}`
  const contact = await (
    await api.post('/api/contacts', { data: { name: 'Robin Vale', organization_id: 1, status: 'lead' } })
  ).json()
  await api.post('/api/activities', {
    data: { type: 'email', description: link, happened_at: new Date().toISOString(), contact_id: contact.id },
  })
  await page.goto(`/contacts/${contact.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: "Can't delete yet" })
  const button = dialog.getByRole('button', { name: `Delete activity: ${link}` })
  const rightEdge = async (item: typeof dialog) => {
    const box = (await item.boundingBox())!
    return box.x + box.width
  }
  await expect(button).toBeVisible()
  expect(await rightEdge(button)).toBeLessThanOrEqual(await rightEdge(dialog))
})

/** Every screen behind the sign-in: its name, address and something that shows it has loaded */
async function allScreens(api: APIRequestContext): Promise<[string, string, string][]> {
  const id = async (kind: string, name: string) => {
    const records = await (await api.get(`/api/${kind}`)).json()
    return records.find((record: any) => record.name === name).id
  }
  return [
    ['dashboard', '/', 'Recent activity'],
    ['organizations', '/organizations', '12 organizations'],
    ['organization', `/organizations/${await id('organizations', 'Juniper Health')}`, 'Add deal'],
    ['contacts', '/contacts', '35 contacts'],
    ['contact', `/contacts/${await id('contacts', 'Priya Raman')}`, 'Log activity'],
    ['deals', '/deals', '45 deals'],
    ['deal', `/deals/${await id('deals', 'Annual support retainer')}`, 'Log activity'],
    ['pipeline', '/pipeline', 'Where the open value sits'],
  ]
}

/** Money, dates and phone numbers outside JetBrains Mono or split over two lines, and badge words in it */
function wrongFonts(page: Page) {
  return page.evaluate(() => {
    const figure = /\$\d|\d%|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d|\(\d{3}\) \d/
    const wrong: string[] = []
    let figures = 0
    for (const element of document.body.querySelectorAll('*')) {
      if (element.closest('.visually-hidden, style, script')) continue
      // Parked off the page, as the charts do to measure text
      if (element.getBoundingClientRect().bottom + scrollY <= 0) continue
      // The element's own text, which React may hold in several pieces
      const own = [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE)
      const text = own
        .map((node) => node.textContent)
        .join('')
        .trim()
      const font = getComputedStyle(element).fontFamily
      if (figure.test(text)) {
        figures++
        if (!font.startsWith('"JetBrains Mono')) wrong.push(text)
        // An inline element has boxes on each line it is on
        const lines = new Set([...element.getClientRects()].map((box) => box.top))
        if (lines.size > 1) wrong.push(`${text} split over two lines`)
      }
      if (['Late', 'Overdue'].includes(text) && !font.startsWith('"Instrument Sans')) wrong.push(`${text} badge`)
    }
    // An empty list must mean the fonts were right, not that nothing was found
    return figures > 0 ? [...new Set(wrong)] : ['no figures were found']
  })
}

test('money, dates and phone numbers are in JetBrains Mono, each on one line, and badges are not (R3)', async ({
  page,
  api,
}) => {
  const wrong: Record<string, string[]> = {}
  const check = async (name: string) => {
    const found = await wrongFonts(page)
    if (found.length) wrong[name] = found
  }

  for (const [name, address, sign] of await allScreens(api)) {
    await page.goto(address)
    await expect(page.getByText(sign, { exact: true }).first()).toBeVisible()
    await check(name)
    if (name !== 'contact') continue

    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page.getByRole('dialog', { name: "Can't delete yet" })).toBeVisible()
    await check('the blocked delete')
  }
  expect(wrong).toEqual({})
})

test('delete buttons are Raspberry (R3)', async ({ page, api }) => {
  const raspberry = 'rgb(239, 71, 111)'
  /** The darker shade, for the trash icons on a light background */
  const raspberryInk = 'rgb(198, 59, 92)'
  const screens = new Map((await allScreens(api)).map(([name, address]) => [name, address]))
  const icon = page.getByRole('button', { name: /^Delete / }).first()

  await page.goto(screens.get('deals')!)
  await expect(icon).toHaveCSS('color', raspberryInk)

  await page.goto(screens.get('contact')!)
  await expect(icon).toHaveCSS('color', raspberryInk)
  const header = page.getByRole('button', { name: 'Delete', exact: true })
  await expect(header).toHaveCSS('background-color', raspberry)
  await header.click()
  const blocked = page.getByRole('dialog', { name: "Can't delete yet" })
  await expect(blocked.getByRole('button', { name: /^Delete activity/ }).first()).toHaveCSS('color', raspberryInk)
})

test('the clear button in a table’s search box empties it (R7)', async ({ page }) => {
  await page.goto('/organizations')
  const search = page.getByRole('searchbox')
  await search.fill('qqqq')
  const box = (await search.boundingBox())!
  // Chrome's button, which sits just inside the right edge
  await page.mouse.click(box.x + box.width - 18, box.y + box.height / 2)
  await expect(search).toHaveValue('')
})

const VIEWS = SIZES.flatMap((size) => (['light', 'dark'] as const).map((mode) => ({ size, mode })))

for (const { size, mode } of VIEWS) {
  test(`every screen fits ${size.width} wide in ${mode} mode, with a screenshot of each (R3)`, async ({
    page,
    api,
  }) => {
    await page.setViewportSize(size)
    // As if chosen before: the app reads it as each page loads
    await page.addInitScript((chosen) => localStorage.setItem('accountable-mode', chosen), mode)
    const screens = await allScreens(api)

    /** Nothing makes the page scroll sideways. Takes a screenshot to look at. */
    const fits = async (name: string) => {
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode)
      await page.evaluate(() => document.fonts.ready)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, `${name} scrolls sideways`).toBeLessThanOrEqual(0)
      await page.screenshot({
        path: join(ROOT, `test-results/screenshots/${name}-${size.width}-${mode}.png`),
        fullPage: true,
      })
    }

    for (const [name, address, sign] of screens) {
      await page.goto(address)
      await expect(page.getByText(sign, { exact: true }).first()).toBeVisible()
      await expect(page.getByRole('button', { name: 'Your menu' })).toBeVisible()
      await fits(name)
    }

    // Still on the pipeline: only the card lists scroll, and no column is cramped
    const down = await page.evaluate(
      () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
    )
    expect(down).toBeLessThanOrEqual(0)
    for (const column of await page.locator('main section').all()) {
      expect((await column.boundingBox())!.width).toBeGreaterThanOrEqual(180)
    }

    await page.goto('/')
    await page.getByRole('button', { name: 'Your menu' }).click()
    const menu = (await page.getByRole('menu').boundingBox())!
    expect(menu.x + menu.width).toBeLessThanOrEqual(size.width)
    expect(menu.y + menu.height).toBeLessThanOrEqual(size.height)
    await fits('menu')

    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
    await fits('sign-in')
  })
}
