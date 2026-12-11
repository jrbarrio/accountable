import type { APIRequestContext, Page } from '@playwright/test'

import { expect, keyboardDrag, test } from './fixtures'

const OPEN = ['new', 'qualified', 'proposal', 'negotiation']
const money = (amount: number) => `$${amount.toLocaleString('en-US')}`
const sum = (deals: any[], field = 'value') => deals.reduce((total, deal) => total + deal[field], 0)

const figure = (page: Page, label: string) =>
  page.locator('dl > div', { has: page.getByText(label, { exact: true }) }).locator('dd').first()

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const sections = (page: Page) => page.getByRole('navigation', { name: 'Sections' })

/** The headline figures worked out from the deals themselves */
async function fromDeals(api: APIRequestContext) {
  const deals: any[] = await (await api.get('/api/deals')).json()
  const now = new Date()
  const monthNumber = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1
  const thisMonth = now.getFullYear() * 12 + now.getMonth()
  const open = deals.filter((d) => OPEN.includes(d.stage))
  const won = deals.filter((d) => d.stage === 'won' && monthNumber(d.close_date) > thisMonth - 12)
  return {
    open,
    'Open pipeline': money(sum(open)),
    'Expected revenue': money(sum(open, 'expected_revenue')),
    'Won this month': money(sum(won.filter((d) => monthNumber(d.close_date) === thisMonth))),
    'Won, 12 months': money(sum(won)),
  }
}

const LABELS = ['Open pipeline', 'Expected revenue', 'Won this month', 'Won, 12 months'] as const

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(region(page, 'Recent activity')).toBeVisible()
})

test('every figure matches the deals (R33, R35, R36, R37)', async ({ page, api }) => {
  const expected = await fromDeals(api)
  for (const label of LABELS) await expect(figure(page, label)).toHaveText(expected[label])

  const bar = region(page, 'Open pipeline by stage').getByRole('listitem')
  await expect(bar).toHaveCount(4)
  for (const [index, stage] of OPEN.entries()) {
    const deals = expected.open.filter((d) => d.stage === stage)
    await expect(bar.nth(index)).toContainText(`${deals.length} deals`)
    await expect(bar.nth(index)).toContainText(money(sum(deals)))
    await expect(bar.nth(index)).toContainText(`${money(sum(deals, 'expected_revenue'))} expected`)
  }

  const funnel = region(page, 'Sales funnel').getByRole('listitem')
  await expect(funnel).toHaveCount(5)
  await expect(funnel.first()).toContainText('100%')

  await expect(region(page, 'Recent activity').getByRole('listitem')).toHaveCount(10)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    '3 follow-ups are overdue and 2 are due today.',
  )
  await expect(region(page, 'Overdue').getByRole('listitem')).toHaveCount(3)
  await expect(region(page, 'Today').getByRole('listitem')).toHaveCount(2)
  await expect(region(page, 'Upcoming').getByRole('listitem')).toHaveCount(6)
})

test('the charts draw twelve months, with details on hover and a table (R34)', async ({ page }) => {
  const revenue = region(page, 'Revenue won by month')
  await expect(revenue.locator('.recharts-area-dots circle')).toHaveCount(12)
  await expect(revenue.locator('.recharts-line-curve')).toHaveCount(2)
  await expect(revenue.getByText('to date', { exact: true })).toBeVisible()
  await expect(revenue.getByRole('row')).toHaveCount(13)

  const won = region(page, 'Deals won by month')
  await expect(won.locator('.recharts-bar-rectangle')).toHaveCount(12)
  await expect(won.getByRole('row')).toHaveCount(13)
  await won.locator('.recharts-bar-rectangle').last().hover()
  await expect(won.locator('.recharts-tooltip-wrapper')).toContainText('to date')
  await expect(won.locator('.recharts-tooltip-wrapper')).toContainText('1 deal')
})

test('the funnel tapers, with each band beside its stage (R36)', async ({ page }) => {
  const funnel = region(page, 'Sales funnel')
  const bands = funnel.locator('.recharts-funnel-trapezoid')
  await expect(bands).toHaveCount(5)

  let above = Infinity
  for (let index = 0; index < 5; index++) {
    const band = (await bands.nth(index).boundingBox())!
    const words = (await funnel.getByRole('listitem').nth(index).boundingBox())!
    expect(band.width).toBeLessThanOrEqual(above)
    above = band.width
    expect(words.x).toBeGreaterThan(band.x + band.width)
    expect(Math.abs(band.y + band.height / 2 - (words.y + words.height / 2))).toBeLessThan(5)
  }
})

test('changes show without a reload (R38)', async ({ page, api }) => {
  await page.evaluate(() => ((window as any).sameDocument = true))
  const before = await fromDeals(api)

  await region(page, 'Overdue').getByRole('checkbox', { name: 'Done: Send the revised quote' }).click()
  await expect(region(page, 'Overdue').getByRole('listitem')).toHaveCount(2)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    '2 follow-ups are overdue and 2 are due today.',
  )

  await sections(page).getByRole('link', { name: 'Pipeline' }).click()
  await keyboardDrag(page, page.locator('article', { hasText: 'Ordering app build' }), ['ArrowRight'])
  await sections(page).getByRole('link', { name: 'Dashboard' }).click()

  const after = await fromDeals(api)
  expect(after['Won this month']).not.toBe(before['Won this month'])
  for (const label of LABELS) await expect(figure(page, label)).toHaveText(after[label])
  await expect(region(page, 'Recent activity').getByRole('listitem').first()).toContainText(
    'Moved from Negotiation to Won',
  )
  expect(await page.evaluate(() => (window as any).sameDocument)).toBe(true)
})

test('from a follow-up, log a call and set the next one (R32, R37, R38)', async ({ page }) => {
  await region(page, 'Overdue').getByRole('link', { name: 'Brand refresh' }).click()
  await expect(page.getByRole('heading', { name: 'Brand refresh', level: 1 })).toBeVisible()
  await expect(page.getByLabel('What happened?')).toBeFocused()

  await page.keyboard.type('They want a smaller first phase')
  await page.getByRole('button', { name: 'Next week' }).click()
  await page.getByRole('button', { name: 'Log call' }).click()
  await page.getByRole('checkbox', { name: 'Done: Send the revised quote' }).check()

  await sections(page).getByRole('link', { name: 'Dashboard' }).click()
  await expect(region(page, 'Upcoming')).toContainText('They want a smaller first phase')
  await expect(region(page, 'Upcoming').getByRole('listitem')).toHaveCount(7)
  await expect(region(page, 'Overdue').getByRole('listitem')).toHaveCount(2)
})

test('with no data it shows zeros and plain messages (R38)', async ({ page, api }) => {
  const months = (await (await api.get('/api/dashboard')).json()).months
  await page.route('**/api/dashboard', (route) =>
    route.fulfill({
      json: {
        today: '2026-01-01',
        open_value: 0,
        expected_revenue: 0,
        won_this_month: 0,
        won_last_12_months: 0,
        months: months.map((m: any) => ({ ...m, value: 0, count: 0 })),
        stages: OPEN.map((stage) => ({ stage, count: 0, value: 0, expected: 0 })),
        funnel: [...OPEN, 'won'].map((stage) => ({ stage, value: 0 })),
        recent: [],
        follow_ups: [],
      },
    }),
  )
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nothing is due today.')
  for (const label of LABELS) await expect(figure(page, label)).toHaveText('$0')
  await expect(page.getByText('No open deals.')).toBeVisible()
  await expect(page.getByText('Nothing logged yet.')).toBeVisible()
})
