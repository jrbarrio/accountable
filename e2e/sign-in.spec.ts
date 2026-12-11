import type { Locator, Page } from '@playwright/test'

import { expect, MARCO, SESSION_KEY, SIGNED_OUT, signIn, test } from './fixtures'

const signInButton = (page: Page) => page.getByRole('button', { name: 'Sign in' })
const sections = (page: Page) => page.getByRole('navigation', { name: 'Sections' })
const heading = (page: Page, name: string) => page.getByRole('heading', { name, level: 1 })

/** The value beside a label in a record page's details */
const detail = (page: Page | Locator, label: string) =>
  page.getByRole('region', { name: 'Details' }).getByText(label, { exact: true }).locator('..').locator('dd')

test.describe('signed out', () => {
  test.use({ account: null })

  test('every address shows the sign-in screen, and stays (R43)', async ({ page }) => {
    for (const address of [
      '/',
      '/organizations',
      '/organizations/1',
      '/contacts',
      '/contacts/1',
      '/deals',
      '/deals/1',
      '/pipeline',
      '/no/such/page',
    ]) {
      await page.goto(address)
      await expect(signInButton(page), address).toBeVisible()
      await expect(sections(page), address).toBeHidden()
      expect(new URL(page.url()).pathname).toBe(address)
    }
  })

  test('signing in lands on the page asked for, and survives a reload (R42, R43)', async ({ page }) => {
    await page.goto('/contacts')
    await signIn(page)
    await expect(heading(page, 'Contacts')).toBeVisible()
    await expect(page.getByText('35 contacts')).toBeVisible()
    await expect(page).toHaveURL(/\/contacts$/)

    await page.reload()
    await expect(page.getByText('35 contacts')).toBeVisible()
  })

  test('a wrong password is refused (R42)', async ({ page, expectedErrors }) => {
    expectedErrors.push(/status of 400/)
    await page.goto('/')
    await signIn(page, { ...MARCO, password: 'not-the-password' })

    await expect(page.getByText("That email and password don't match.")).toBeVisible()
    await expect(sections(page)).toBeHidden()
  })

  test('with storage blocked, a sign-in lasts until a reload (R42)', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Blocked', 'SecurityError')
        },
      })
    })
    await page.goto('/')
    await signIn(page)
    await sections(page).getByRole('link', { name: 'Deals' }).click()
    await expect(page.getByText('45 deals')).toBeVisible()

    await page.reload()
    await expect(signInButton(page)).toBeVisible()
  })
})

test('a refused token brings back the sign-in screen (R43)', async ({ page, expectedErrors }) => {
  // The API refuses it, and so does the stand-in when asked to end that sign-in
  expectedErrors.push(/status of 40[13]/)
  await page.goto('/')
  await expect(sections(page)).toBeVisible()

  // The same sign-in, with a signature the backend can't accept
  await page.evaluate((key) => {
    const session = JSON.parse(localStorage.getItem(key)!)
    const [header, claims, signature] = session.access_token.split('.')
    session.access_token = `${header}.${claims}.${[...signature].reverse().join('')}`
    localStorage.setItem(key, JSON.stringify(session))
  }, SESSION_KEY)
  await page.reload()

  await expect(page.getByText('Your sign-in has ended. Sign in again.')).toBeVisible()
  await expect(signInButton(page)).toBeVisible()
  await expect(sections(page)).toBeHidden()
})

test('two people: each record names who added it and who last changed it (R4, R45)', async ({ page, browser }) => {
  // Ada, who the test starts signed in as, adds an organization
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  const adding = page.getByRole('dialog', { name: 'Add organization' })
  await adding.getByLabel('Name').fill('Quarry Lane Studio')
  await adding.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('link', { name: 'Quarry Lane Studio' }).click()
  await expect(detail(page, 'Added by')).toHaveText('Ada Fenwick')
  await expect(detail(page, 'Last changed by')).toHaveText('Ada Fenwick')

  // Marco, in a separate browser, edits it and logs a call on one of the sample contacts
  const context = await browser.newContext({ storageState: SIGNED_OUT })
  const theirs = await context.newPage()
  await theirs.goto(page.url())
  await signIn(theirs, MARCO)
  await theirs.getByRole('button', { name: 'Edit', exact: true }).click()
  const editing = theirs.getByRole('dialog', { name: 'Edit organization' })
  await editing.getByLabel('Industry').fill('Design')
  await editing.getByRole('button', { name: 'Save' }).click()
  await expect(detail(theirs, 'Last changed by')).toHaveText('Marco Silva')
  await expect(detail(theirs, 'Added by')).toHaveText('Ada Fenwick')

  await theirs.goto('/contacts')
  await theirs.getByRole('link', { name: 'Priya Raman' }).click()
  await expect(detail(theirs, 'Added by')).toHaveText('Sample data')
  await theirs.getByLabel('What happened?').fill('Agreed the next step')
  await theirs.getByRole('button', { name: 'Log call' }).click()
  const entry = (on: Page) =>
    on.getByRole('region', { name: 'Timeline' }).getByRole('listitem').filter({ hasText: 'Agreed the next step' })
  await expect(entry(theirs)).toContainText('Marco Silva')
  const contactPage = theirs.url()
  await context.close()

  // Ada sees what Marco did
  await page.reload()
  await expect(detail(page, 'Added by')).toHaveText('Ada Fenwick')
  await expect(detail(page, 'Last changed by')).toHaveText('Marco Silva')
  await page.goto(contactPage)
  await expect(entry(page)).toContainText('Marco Silva')
})
