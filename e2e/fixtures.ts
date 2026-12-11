import { execFileSync } from 'node:child_process'

import { expect, test as base, request, type APIRequestContext, type Locator, type Page } from '@playwright/test'

import { ADA, ROOT, SETTINGS, type Account } from './settings'

export { ADA, MARCO } from './settings'

/** Back to the sample data, using the app's own seed command on the test database. */
function reseed() {
  execFileSync('uv', ['run', '--offline', '-m', 'app.seed'], {
    cwd: ROOT,
    env: { ...process.env, ...SETTINGS },
    stdio: 'pipe',
  })
}

/** Where supabase-js keeps the sign-in in the browser, named after the project's address */
export const SESSION_KEY = `sb-${new URL(SETTINGS.SUPABASE_URL).hostname.split('.')[0]}-auth-token`

type Session = { access_token: string; refresh_token: string; expires_at: number }

/** A sign-in from the stand-in, as supabase-js would get one */
async function newSession(account: Account): Promise<Session> {
  const response = await fetch(`${SETTINGS.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: SETTINGS.SUPABASE_PUBLISHABLE_KEY },
    body: JSON.stringify(account),
  })
  if (!response.ok) throw new Error(`The stand-in didn't sign in ${account.email}: ${response.status}`)
  return response.json()
}

/** A browser's storage with nobody signed in */
export const SIGNED_OUT = { cookies: [], origins: [] }

/** Fills in the sign-in screen and presses "Sign in" */
export async function signIn(page: Page, account: Account = ADA) {
  await page.getByLabel('Email').fill(account.email)
  await page.getByLabel('Password').fill(account.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

/** Set in playwright.config.ts, or by a test with `test.use` */
export type Options = {
  reseedFirst: boolean
  /** Who the test starts signed in as, or null for nobody */
  account: Account | null
}

type Fixtures = {
  session: Session | null
  /** The API, called with the same sign-in as the page. Use it in place of `page.request`. */
  api: APIRequestContext
  /** Console errors a test expects, such as the browser's note of a refused save */
  expectedErrors: RegExp[]
  freshData: void
  noConsoleErrors: void
}

export const test = base.extend<Fixtures & Options>({
  reseedFirst: [true, { option: true }],
  account: [ADA, { option: true }],
  session: async ({ account }, use) => use(account ? await newSession(account) : null),
  // Put in the browser before the test starts, and not again, so signing out lasts
  storageState: async ({ session, baseURL }, use) => {
    if (!session) return use(SIGNED_OUT)
    const localStorage = [{ name: SESSION_KEY, value: JSON.stringify(session) }]
    await use({ cookies: [], origins: [{ origin: baseURL!, localStorage }] })
  },
  api: async ({ session, baseURL }, use) => {
    const api = await request.newContext({
      baseURL,
      extraHTTPHeaders: {
        ...(session && { Authorization: `Bearer ${session.access_token}` }),
        // The browser's own zone, so both agree on what today is
        'X-Time-Zone': Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    })
    await use(api)
    await api.dispose()
  },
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
