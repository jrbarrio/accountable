import type { Page } from '@playwright/test'

import { choose, expect, keyboardDrag, mouseDrag, REFUSED, saved, test } from './fixtures'

const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const cards = (page: Page, name: string) => column(page, name).locator('article')
const card = (page: Page, name: string) => page.locator('article', { hasText: name })
const order = (page: Page, name: string) => cards(page, name).locator('h3').allInnerTexts()
const heading = (page: Page, name: string) => column(page, name).locator('header')
const total = (page: Page, label: string) => page.locator('dl div', { hasText: label }).locator('dd')
const share = (page: Page) => page.getByRole('list', { name: 'Open value by stage' })

test.beforeEach(async ({ page }) => {
  await page.goto('/pipeline')
  await expect(cards(page, 'New')).toHaveCount(6)
})

test('a column per stage with its totals, and late cards standing out (R24, R25, R28)', async ({ page }) => {
  for (const [name, count, value, expected] of [
    ['New', 6, '$113,000', '$11,300'],
    ['Qualified', 5, '$147,500', '$36,875'],
    ['Proposal', 6, '$264,500', '$127,550'],
    ['Negotiation', 5, '$252,000', '$193,400'],
    ['Won', 16, '$539,000', '$539,000'],
    ['Lost', 7, '$227,000', '$0'],
  ] as const) {
    await expect(cards(page, name)).toHaveCount(count)
    await expect(heading(page, name)).toContainText(value)
    await expect(heading(page, name)).toContainText(`${expected} expected`)
  }
  await expect(total(page, 'Open deals')).toHaveText('$777,000')
  await expect(total(page, 'Expected revenue')).toHaveText('$369,125')
  await expect(share(page).getByRole('listitem')).toHaveText([
    'New 15%',
    'Qualified 19%',
    'Proposal 34%',
    'Negotiation 32%',
  ])

  const late = page.locator('article', { has: page.getByText('Late', { exact: true }) })
  await expect(late).toHaveCount(4)
  await expect(late.first()).toHaveCSS('background-color', 'rgb(253, 229, 235)')
})

test('a mouse drag changes the stage, and totals move before the save returns (R19, R26, R28)', async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })

  const moving = card(page, 'Booking journey redesign') // $28,000 at 10%
  await mouseDrag(page, moving, cards(page, 'Qualified').nth(1))

  await expect(cards(page, 'Qualified')).toHaveCount(6)
  await expect(cards(page, 'New')).toHaveCount(5)
  await expect(heading(page, 'New')).toContainText('$85,000')
  await expect(heading(page, 'Qualified')).toContainText('$175,500')
  await expect(total(page, 'Expected revenue')).toHaveText('$373,325')
  await expect(share(page).getByRole('listitem').first()).toHaveText('New 11%')
  await expect(moving).toContainText('25%')
  await expect(page).toHaveURL(/\/pipeline$/)
  const dropped = await order(page, 'Qualified')
  expect(dropped).toContain('Booking journey redesign')

  const response = saved(page)
  release()
  expect((await response).ok()).toBe(true)
  await page.reload()
  await expect(cards(page, 'Qualified')).toHaveCount(6)
  expect(await order(page, 'Qualified')).toEqual(dropped)
})

test('a mouse drag is saved with reduced motion on (R26)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const response = saved(page)
  await mouseDrag(page, card(page, 'Booking journey redesign'), cards(page, 'Qualified').nth(1))

  expect((await response).ok()).toBe(true)
  await page.reload()
  await expect(column(page, 'Qualified').locator('article', { hasText: 'Booking journey redesign' })).toBeVisible()
})

test('clicking anywhere on a card opens the deal', async ({ page }) => {
  await card(page, 'Ordering app build').getByText('Castellan Foods').click()
  await expect(page.getByRole('heading', { name: 'Ordering app build', level: 1 })).toBeVisible()
})

test('a drag that ends where it began does not open the deal', async ({ page }) => {
  const moving = card(page, 'Booking journey redesign')
  await mouseDrag(page, moving, moving)
  await expect(page).toHaveURL(/\/pipeline$/)
})

test('a drag cancelled with Escape does not open the deal', async ({ page }) => {
  const moving = card(page, 'Booking journey redesign')
  const box = (await moving.boundingBox())!
  await page.mouse.move(box.x + 40, box.y + 12)
  await page.mouse.down()
  await page.mouse.move(box.x + 100, box.y + 12, { steps: 8 })
  await page.keyboard.press('Escape')
  await expect(moving).not.toHaveCSS('position', 'fixed') // back in its place
  await page.mouse.up() // still over the card
  await expect(page).toHaveURL(/\/pipeline$/)
})

test('a keyboard drag moves a card down and up its column, and it stays there (R26)', async ({ page }) => {
  const names = await order(page, 'Proposal')
  const mover = card(page, 'Loyalty scheme design') // fourth, with a probability set by hand
  expect(names[3]).toBe('Loyalty scheme design')
  await mover.scrollIntoViewIfNeeded()

  await keyboardDrag(page, mover, ['ArrowDown'])
  const down = [...names]
  ;[down[3], down[4]] = [down[4], down[3]]
  expect(await order(page, 'Proposal')).toEqual(down)

  await keyboardDrag(page, mover, ['ArrowUp', 'ArrowUp'])
  const up = names.filter((name) => name !== 'Loyalty scheme design')
  up.splice(2, 0, 'Loyalty scheme design')
  expect(await order(page, 'Proposal')).toEqual(up)

  await page.reload()
  await expect(cards(page, 'Proposal')).toHaveCount(6)
  expect(await order(page, 'Proposal')).toEqual(up)
  await expect(mover).toContainText('40%')
})

test('winning closes today and makes a customer, and moving back undoes the deal (R21, R22)', async ({ page }) => {
  const deal = card(page, 'Ordering app build')
  const expected = await deal.getByText(/^Closes /).innerText()
  const today = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date())

  await keyboardDrag(page, deal, ['ArrowRight'])
  await expect(column(page, 'Won').locator('article', { hasText: 'Ordering app build' })).toBeVisible()
  await expect(deal).toContainText(`Closed ${today}`)
  await expect(deal).toContainText('100%')

  await keyboardDrag(page, deal, ['ArrowLeft'])
  await expect(column(page, 'Negotiation').locator('article', { hasText: 'Ordering app build' })).toBeVisible()
  await expect(deal).toContainText(expected)
  await expect(deal).toContainText('75%')

  await deal.getByRole('link', { name: 'Ordering app build' }).click()
  await expect(page.getByRole('region', { name: 'Timeline' })).toContainText('Moved from Won to Negotiation')
  await page.getByRole('region', { name: 'Details' }).getByRole('link').last().click()
  await expect(page.locator('h1 + *')).toHaveText('Customer')
})

test('a deal added to a column starts at that stage, at the top (R27)', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal to Proposal' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add deal' })
  await expect(dialog.getByRole('combobox', { name: 'Stage' })).toHaveText('Proposal')
  await expect(dialog.getByLabel('Probability (%)')).toHaveValue('50')
  await dialog.getByLabel('Name').fill('Warranty portal')
  await choose(dialog, 'Organization', 'Foxglove Trust')
  await dialog.getByRole('combobox', { name: 'Main contact' }).fill('Robin Vale')
  await page.getByRole('option', { name: 'Add contact' }).click()
  await page.getByRole('dialog', { name: 'Add contact' }).getByRole('button', { name: 'Save' }).click()
  await dialog.getByLabel('Value (US$)').fill('10000')
  await dialog.getByRole('button', { name: 'Save' }).click()

  await expect(cards(page, 'Proposal')).toHaveCount(7)
  expect((await order(page, 'Proposal'))[0]).toBe('Warranty portal')
  await expect(heading(page, 'Proposal')).toContainText('$274,500')
})

test('reopening is refused when the contact has left, and the card goes back (R14)', async ({ page, expectedErrors }) => {
  expectedErrors.push(REFUSED)
  // Move the contact of a won deal to another organization
  const deals = await (await page.request.get('/api/deals')).json()
  const busy = new Set(
    deals.filter((d: any) => !['won', 'lost'].includes(d.stage)).map((d: any) => d.contact_id),
  )
  const won = deals.find((d: any) => d.stage === 'won' && !busy.has(d.contact_id))
  const contact = await (await page.request.get(`/api/contacts/${won.contact_id}`)).json()
  const organizations = await (await page.request.get('/api/organizations')).json()
  const elsewhere = organizations.find((o: any) => o.name === 'Foxglove Trust')
  const { name, status, email, phone, job_title } = contact
  const moved = await page.request.put(`/api/contacts/${contact.id}`, {
    data: { name, status, email, phone, job_title, organization_id: elsewhere.id },
  })
  expect(moved.ok()).toBe(true)
  await page.reload()

  const deal = column(page, 'Won').locator('article', { hasText: won.name })
  await deal.scrollIntoViewIfNeeded()
  await keyboardDrag(page, card(page, won.name), ['ArrowLeft'])

  await expect(
    page.getByText(`${name} no longer works at ${won.organization_name}. Edit the deal and choose another contact to reopen it.`),
  ).toBeVisible()
  await expect(deal).toBeVisible()
  await expect(cards(page, 'Won')).toHaveCount(16)
  await expect(cards(page, 'Negotiation')).toHaveCount(5)
})
