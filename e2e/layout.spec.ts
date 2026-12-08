import { join } from 'node:path'

import { expect, test } from './fixtures'
import { ROOT } from './settings'

const SIZES = [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
]

for (const size of SIZES) {
  test(`every screen fits ${size.width} wide, with a screenshot of each (R3)`, async ({ page }) => {
    await page.setViewportSize(size)
    const id = async (kind: string, name: string) => {
      const records = await (await page.request.get(`/api/${kind}`)).json()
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

    for (const [name, address, sign] of screens) {
      await page.goto(address)
      await expect(page.getByText(sign, { exact: true }).first()).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, `${name} scrolls sideways`).toBeLessThanOrEqual(0)
      await page.screenshot({
        path: join(ROOT, `test-results/screenshots/${name}-${size.width}.png`),
        fullPage: true,
      })
    }

    // Still on the pipeline: only the card lists scroll, and no column is cramped
    const down = await page.evaluate(
      () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
    )
    expect(down).toBeLessThanOrEqual(0)
    for (const column of await page.locator('main section').all()) {
      expect((await column.boundingBox())!.width).toBeGreaterThanOrEqual(180)
    }
  })
}
