import { execFileSync } from 'node:child_process'

import { expect, test as base, type Locator, type Page } from '@playwright/test'

import { ROOT, TEST_DB } from './settings'

/** Back to the sample data, using the app's own seed command on the test database. */
function reseed() {
  execFileSync('uv', ['run', '--offline', '-m', 'app.seed'], {
    cwd: ROOT,
    env: { ...process.env, ACCOUNTABLE_DB: TEST_DB },
    stdio: 'pipe',
  })
}

/** Set in playwright.config.ts */
export type Options = { reseedFirst: boolean }

type Fixtures = {
  /** Console errors a test expects, such as the browser's note of a refused save */
  expectedErrors: RegExp[]
  freshData: void
  noConsoleErrors: void
}

export const test = base.extend<Fixtures & Options>({
  reseedFirst: [true, { option: true }],
  expectedErrors: async ({}, use) => use([]),
  freshData: [
    async ({ reseedFirst }, use) => {
      if (reseedFirst) reseed()
      await use()
    },
    { auto: true },
  ],
  noConsoleErrors: [
    async ({ page, expectedErrors }, use) => {
      const errors: string[] = []
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
      page.on('pageerror', (error) => errors.push(error.message))
      await use()
      expect(errors.filter((error) => !expectedErrors.some((known) => known.test(error)))).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** The browser logs every refused request. */
export const REFUSED = /status of 409/

/** The first cell of every table row, top to bottom */
export const firstColumn = (page: Page) => page.locator('tbody tr td:first-child').allInnerTexts()

export const row = (page: Page, name: string) =>
  page.locator('tbody tr', { has: page.getByRole('link', { name, exact: true }) })

/** Choose from a searchable list or a short fixed one. */
export async function choose(scope: Page | Locator, label: string, option: string) {
  const control = scope.getByRole('combobox', { name: label })
  await control.click()
  const page = 'page' in scope ? scope.page() : scope
  await page.getByRole('option', { name: option, exact: true }).click()
}

/** The request that saves a dropped card */
export const saved = (page: Page) => page.waitForResponse((response) => response.url().endsWith('/move'))

/** Lift with Space, steer with the arrow keys, drop with Space. */
export async function keyboardDrag(page: Page, item: Locator, keys: string[]) {
  const response = saved(page)
  await item.focus()
  await page.keyboard.press('Space')
  await expect(item).toHaveCSS('position', 'fixed')
  for (const key of keys) {
    await page.keyboard.press(key)
    await page.waitForTimeout(150) // the cards slide into place
  }
  await page.keyboard.press('Space')
  await response
  await expect(item).not.toHaveCSS('position', 'fixed')
}

export async function mouseDrag(page: Page, item: Locator, onto: Locator) {
  const from = (await item.boundingBox())!
  const to = (await onto.boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + 12)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + 12, { steps: 4 })
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 25 })
  await page.waitForTimeout(250)
  await page.mouse.up()
}
