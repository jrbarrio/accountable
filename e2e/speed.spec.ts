import { execFileSync } from 'node:child_process'

import { expect, keyboardDrag, test } from './fixtures'
import { ROOT, TEST_DB } from './settings'

const LIMIT = 2000

async function timed(label: string, action: () => Promise<unknown>) {
  const start = Date.now()
  await action()
  const elapsed = Date.now() - start
  console.log(`${label}: ${elapsed} ms`)
  return elapsed
}

test('500 contacts and 500 deals stay quick (R6)', async ({ page }) => {
  execFileSync('uv', ['run', '--offline', 'backend/tests/bulk_data.py'], {
    cwd: ROOT,
    env: { ...process.env, ACCOUNTABLE_DB: TEST_DB },
    stdio: 'pipe',
  })

  expect(
    await timed('Contacts table', async () => {
      await page.goto('/contacts')
      await expect(page.getByText('500 contacts')).toBeVisible()
    }),
  ).toBeLessThan(LIMIT)

  expect(
    await timed('Deals table', async () => {
      await page.goto('/deals')
      await expect(page.getByText('500 deals')).toBeVisible()
    }),
  ).toBeLessThan(LIMIT)

  // Thirteen keystrokes, each filtering 500 rows
  expect(
    await timed('Typing a search', async () => {
      await page.getByRole('searchbox').pressSequentially('bulk deal 454')
      await expect(page.getByText('1 of 500 deals')).toBeVisible()
    }),
  ).toBeLessThan(LIMIT)

  const cards = page.locator('article')
  expect(
    await timed('Board', async () => {
      await page.goto('/pipeline')
      await expect(cards).toHaveCount(500)
    }),
  ).toBeLessThan(LIMIT)

  const mover = page.getByRole('region', { name: 'Negotiation', exact: true }).locator('article').first()
  const name = await mover.locator('h3').innerText()
  const card = page.locator('article', { has: page.getByRole('link', { name, exact: true }) })
  expect(
    await timed('Keyboard drag, lift to saved', () => keyboardDrag(page, card, ['ArrowRight'])),
  ).toBeLessThan(LIMIT)
  await expect(page.getByRole('region', { name: 'Won', exact: true }).locator('article', { hasText: name })).toBeVisible()
})
