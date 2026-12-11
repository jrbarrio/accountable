import { join } from 'node:path'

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

const VIEWS = SIZES.flatMap((size) => (['light', 'dark'] as const).map((mode) => ({ size, mode })))

for (const { size, mode } of VIEWS) {
  test(`every screen fits ${size.width} wide in ${mode} mode, with a screenshot of each (R3)`, async ({
    page,
    api,
  }) => {
    await page.setViewportSize(size)
    // As if chosen before: the app reads it as each page loads
    await page.addInitScript((chosen) => localStorage.setItem('accountable-mode', chosen), mode)
    const id = async (kind: string, name: string) => {
      const records = await (await api.get(`/api/${kind}`)).json()
      return records.find((record: any) => record.name === name).id
    }
    const screens: [string, string, string][] = [
      ['dashboard', '/', 'Recent activity'],
      ['organizations', '/organizations', '12 organizations'],
      ['organization', `/organizations/${await id('organizations', 'Juniper Health')}`, 'Add deal'],
      ['contacts', '/contacts', '35 contacts'],
      ['contact', `/contacts/${await id('contacts', 'Priya Raman')}`, 'Log activity'],
      ['deals', '/deals', '45 deals'],
      ['deal', `/deals/${await id('deals', 'Annual support retainer')}`, 'Log activity'],
      ['pipeline', '/pipeline', 'Where the open value sits'],
    ]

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
