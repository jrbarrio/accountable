import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { ROOT, SETTINGS } from './settings'

const box = (page: Page) => page.getByRole('combobox', { name: 'Search organizations, contacts and deals' })
const results = (page: Page, kind: string) => page.getByRole('group', { name: kind }).getByRole('option')

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('part of a name in any case finds an organization, a contact and a deal, and opens each (R47)', async ({
  page,
}) => {
  for (const [kind, name, second, section] of [
    ['Organizations', 'Tideway Software', 'Software', 'organizations'],
    ['Contacts', 'Helen Ward', 'Castellan Foods', 'contacts'],
    ['Deals', 'Warehouse process review', 'Kestrel Freight · Proposal', 'deals'],
  ]) {
    await box(page).fill('wAR')
    await expect(results(page, kind)).toHaveCount(1)
    await expect(results(page, kind)).toContainText(name)
    await expect(results(page, kind)).toContainText(second)

    await results(page, kind).click()

    await expect(page).toHaveURL(new RegExp(`/${section}/\\d+$`))
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
    await expect(box(page)).toHaveValue('')
    await expect(page.getByRole('listbox')).toBeHidden()
  }
})

test('the keyboard alone finds and opens a record (R47)', async ({ page }) => {
  await box(page).focus()
  await page.keyboard.type('war')
  await expect(results(page, 'Contacts')).toHaveCount(1)

  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')

  await expect(page.getByRole('heading', { name: 'Helen Ward', level: 1 })).toBeVisible()
  await expect(box(page)).toHaveValue('')
})

test('a long list of results stays on the smallest screen, and the arrow keys reach its end (R3)', async ({ page }) => {
  await box(page).fill('a')
  await expect(page.getByRole('option')).toHaveCount(15) // five of each kind
  await page.screenshot({ path: join(ROOT, 'test-results/screenshots/search-1280.png') })

  const popup = (await page.getByRole('listbox').locator('..').boundingBox())!
  const window = page.viewportSize()!
  expect(popup.x).toBeGreaterThanOrEqual(0)
  expect(popup.x + popup.width).toBeLessThanOrEqual(window.width)
  expect(popup.y + popup.height).toBeLessThanOrEqual(window.height)

  // Up from the first goes to the last, which the list scrolls to
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('option').last()).toHaveAttribute('data-highlighted')
  await expect(page.getByRole('option').last()).toBeInViewport({ ratio: 1 })
})

test('search stays quick with 500 contacts and 500 deals (R6)', async ({ page }) => {
  execFileSync('uv', ['run', '--offline', 'backend/tests/bulk_data.py'], {
    cwd: ROOT,
    env: { ...process.env, ...SETTINGS },
    stdio: 'pipe',
  })

  // Thirteen keystrokes, each looking through every name
  const start = Date.now()
  await box(page).pressSequentially('bulk deal 454')
  await expect(results(page, 'Deals')).toContainText('Bulk deal 454')
  const elapsed = Date.now() - start
  console.log(`Searching: ${elapsed} ms`)
  expect(elapsed).toBeLessThan(2000)
})
