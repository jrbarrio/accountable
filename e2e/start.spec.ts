import { existsSync } from 'node:fs'

import { expect, test } from './fixtures'
import { TEST_DB } from './settings'

const NEW_DATABASE = { tag: '@new-database' }

test('a new database lands on the dashboard, with data in every section (R1, R40)', NEW_DATABASE, async ({ page }) => {
  await page.goto('/')
  const sections = page.getByRole('navigation', { name: 'Sections' })
  await expect(sections.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('region', { name: 'Overdue' }).getByRole('listitem').first()).toBeVisible()

  await sections.getByRole('link', { name: 'Organizations' }).click()
  await expect(page.getByText('12 organizations')).toBeVisible()
  await sections.getByRole('link', { name: 'Contacts' }).click()
  await expect(page.getByText('35 contacts')).toBeVisible()
  await sections.getByRole('link', { name: 'Deals' }).click()
  await expect(page.getByText('45 deals')).toBeVisible()
  await sections.getByRole('link', { name: 'Pipeline' }).click()
  await expect(page.locator('article')).toHaveCount(45)
  await sections.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('follow-ups')
})

test('every record has an address that survives a reload (R2)', async ({ page }) => {
  for (const [section, name] of [
    ['/organizations', 'Juniper Health'],
    ['/contacts', 'Priya Raman'],
    ['/deals', 'Annual support retainer'],
  ]) {
    await page.goto(section)
    await page.getByRole('link', { name, exact: true }).first().click()
    await expect(page).toHaveURL(new RegExp(`${section}/\\d+$`))
    await page.reload()
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  }
})

test('an unknown address says so', async ({ page }) => {
  await page.goto('/nowhere')
  await expect(page.getByRole('heading', { name: "This page doesn't exist" })).toBeVisible()
})

test('the web server hands out no file from the repo (R49)', async ({ request }) => {
  expect(existsSync(TEST_DB)).toBe(true)
  const app = await (await request.get('/')).text()
  const database = TEST_DB.replaceAll('\\', '/').replace(/^\//, '')
  for (const address of [
    `/${database}`,
    `/%2F${database}`,
    // The built app is one folder below the test database, and two below the repo's root
    '/..%2Faccountable.db',
    '/assets/..%2F..%2Faccountable.db',
    '/..%2F..%2F..%2Fpackage.json',
    '/backend/app/main.py',
    '/.env.example',
  ]) {
    // Asked as a script would and as a browser would: either nothing, or the app itself
    for (const headers of [undefined, { Accept: 'text/html' }]) {
      const response = await request.get(address, { headers })
      expect(response.status() === 404 || (await response.text()) === app, address).toBe(true)
    }
  }
})

test('a web page from another address cannot read or change the data', async ({ api }) => {
  // Another app on this computer, asking to read and then to delete
  const headers = { Origin: 'http://localhost:3000', 'Access-Control-Request-Method': 'DELETE' }
  for (const method of ['GET', 'OPTIONS']) {
    const response = await api.fetch('/api/organizations/1', { method, headers })
    expect(response.headers()['access-control-allow-origin'], method).toBeUndefined()
  }
})

test('deleting from a record page returns to its list (R17)', async ({ page, api }) => {
  // Records with nothing linked to them
  for (const [section, name, left] of [
    ['organizations', 'Foxglove Trust', '11 organizations'],
    ['contacts', 'Owen Pratt', '34 contacts'],
  ]) {
    await page.goto(`/${section}`)
    await page.getByRole('link', { name, exact: true }).click()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await page.getByRole('dialog', { name: `Delete ${name}?` }).getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`/${section}$`))
    await expect(page.getByText(left)).toBeVisible()
  }

  const deals = await (await api.get('/api/deals')).json()
  let untouched: any
  for (const deal of deals) {
    const detail = await (await api.get(`/api/deals/${deal.id}`)).json()
    if (detail.activities.length === 0) {
      untouched = deal
      break
    }
  }
  await page.goto(`/deals/${untouched.id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page).toHaveURL(/\/deals$/)
  await expect(page.getByText('44 deals')).toBeVisible()
})
