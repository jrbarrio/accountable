import { join } from 'node:path'

import type { Page } from '@playwright/test'

import { ADA, expect, signIn, test } from './fixtures'
import { ROOT, SETTINGS } from './settings'

const menuButton = (page: Page) => page.getByRole('button', { name: 'Your menu' })
const signInButton = (page: Page) => page.getByRole('button', { name: 'Sign in' })
const themeChoice = (page: Page, name: string) => page.getByRole('menuitemradio', { name })

async function signOut(page: Page) {
  await menuButton(page).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
}

test('your initials open a menu with your name, the themes and signing out (R44, R46)', async ({ page }) => {
  await page.goto('/')
  await expect(menuButton(page)).toHaveText('AF')

  await menuButton(page).click()

  const menu = page.getByRole('menu')
  await expect(menu).toContainText('Ada Fenwick')
  await expect(menu).toContainText(ADA.email)
  await expect(menu.getByRole('group', { name: 'Theme' }).getByRole('menuitemradio')).toHaveText([
    'Light',
    'Dark',
    'System',
  ])
  await expect(themeChoice(page, 'Light')).toBeChecked()
  await expect(menu.getByRole('menuitem', { name: 'Sign out' })).toBeVisible()
  await page.screenshot({ path: join(ROOT, 'test-results/screenshots/menu-light.png') })

  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
})

test('signing out in one tab signs out the other (R43, R44)', async ({ page, context }) => {
  const other = await context.newPage()
  await page.goto('/')
  await other.goto('/contacts')
  await expect(other.getByText('35 contacts')).toBeVisible()

  await signOut(page)

  await expect(signInButton(page)).toBeVisible()
  await expect(signInButton(other)).toBeVisible()
  await expect(other.getByText('35 contacts')).toBeHidden()
  // It was asked for, so neither tab says the sign-in has ended
  for (const tab of [page, other]) await expect(tab.getByText('Your sign-in has ended.')).toBeHidden()
})

test('signing out works with Supabase unreachable, and keeps the theme (R3, R44)', async ({ page, expectedErrors }) => {
  expectedErrors.push(/Failed to load resource/)
  await page.goto('/')
  await menuButton(page).click()
  await themeChoice(page, 'Dark').click()
  await page.keyboard.press('Escape')
  await page.route(`${SETTINGS.SUPABASE_URL}/**`, (route) => route.abort())

  await signOut(page)

  await expect(signInButton(page)).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
  // Forgotten, not only hidden
  await page.reload()
  await expect(signInButton(page)).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')

  await page.unroute(`${SETTINGS.SUPABASE_URL}/**`)
  await signIn(page)
  await menuButton(page).click()
  await expect(themeChoice(page, 'Dark')).toBeChecked()
})
