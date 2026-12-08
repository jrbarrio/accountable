import { choose, expect, test } from './fixtures'
import type { Page } from '@playwright/test'

const timeline = (page: Page) => page.getByRole('region', { name: 'Timeline' })
const entries = (page: Page) => timeline(page).getByRole('listitem')
const logBox = (page: Page) => page.getByRole('region', { name: 'Log activity' })

async function openDeal(page: Page, name: string) {
  await page.goto('/deals')
  await page.getByRole('link', { name }).click()
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
}

test('a call with a follow-up shows on the deal and its contact, newest first (R29, R30)', async ({ page }) => {
  await openDeal(page, 'Annual support retainer')
  const box = logBox(page)
  await expect(box.getByRole('radio', { name: 'Call' })).toBeChecked()
  await box.getByRole('button', { name: 'Log call' }).click()
  await expect(box.getByText('Describe what happened.')).toBeVisible()

  await box.getByLabel('What happened?').fill('Agreed the January start')
  await box.getByRole('button', { name: 'Tomorrow' }).click()
  await box.getByRole('button', { name: 'Log call' }).click()

  await expect(entries(page).first()).toContainText('Agreed the January start')
  await expect(entries(page).first()).toContainText('Follow up')
  await expect(box.getByLabel('What happened?')).toHaveValue('')

  // Ctrl+Enter saves, with the type chosen
  await box.getByRole('radio', { name: 'Email' }).check()
  await box.getByLabel('What happened?').fill('Sent the contract')
  await box.getByLabel('What happened?').press('Control+Enter')
  await expect(entries(page).first()).toContainText('Sent the contract')
  await expect(entries(page).first()).toContainText('Email')

  await page.getByRole('link', { name: 'Priya Raman' }).click()
  await expect(entries(page).first()).toContainText('Sent the contract')
  await expect(entries(page).first()).toContainText('on Annual support retainer')
  await expect(entries(page).nth(1)).toContainText('Agreed the January start')

  // Logged on the contact, it has no deal to name
  await logBox(page).getByLabel('What happened?').fill('Quick catch-up')
  await logBox(page).getByRole('button', { name: 'Log call' }).click()
  await expect(entries(page).first()).toContainText('Quick catch-up')
  await expect(entries(page).first()).not.toContainText(' on ')
})

test('text over the limit is refused beside its field', async ({ page }) => {
  await openDeal(page, 'Annual support retainer')
  const box = logBox(page)
  await box.getByLabel('What happened?').fill('a'.repeat(5001))
  await box.getByRole('button', { name: 'Log call' }).click()
  await expect(box.getByText('Use 5,000 characters or fewer.')).toBeVisible()

  await box.getByLabel('What happened?').fill('a'.repeat(5000))
  await box.getByRole('button', { name: 'Log call' }).click()
  await expect(box.getByLabel('What happened?')).toHaveValue('')
})

test('pressing Ctrl+Enter again while saving logs it once', async ({ page }) => {
  await openDeal(page, 'Annual support retainer')
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  let sent = 0
  await page.route('**/api/activities', async (route) => {
    sent++
    await held
    await route.continue()
  })
  const field = logBox(page).getByLabel('What happened?')
  await field.fill('Only once')
  // Twice at once, then again with the save well under way
  await field.press('Control+Enter')
  await field.press('Control+Enter')
  await expect(logBox(page).getByRole('button', { name: 'Log call' })).toBeDisabled()
  await field.press('Control+Enter')
  release()

  await expect(field).toHaveValue('')
  await expect(entries(page).filter({ hasText: 'Only once' })).toHaveCount(1)
  expect(sent).toBe(1)
})

test('a follow-up date with part missing is refused, not dropped (R32)', async ({ page }) => {
  await openDeal(page, 'Annual support retainer')
  const box = logBox(page)
  const date = box.getByLabel('Follow up', { exact: true })
  const refusal = box.getByText('Enter the whole date, or clear it.')
  const typeNoYear = async () => {
    await date.focus()
    await page.keyboard.type('1215')
  }

  await box.getByLabel('What happened?').fill('Half a date')
  await typeNoYear()
  await box.getByRole('button', { name: 'Log call' }).click()
  await expect(refusal).toBeVisible()
  await expect(entries(page).filter({ hasText: 'Half a date' })).toHaveCount(0)

  // A shortcut fills the whole date
  await box.getByRole('button', { name: 'Tomorrow' }).click()
  await expect(refusal).toHaveCount(0)
  await box.getByRole('button', { name: 'Log call' }).click()
  await expect(entries(page).filter({ hasText: 'Half a date' })).toContainText('Follow up')

  // Clearing what was typed is fine too
  await box.getByLabel('What happened?').fill('No follow-up after all')
  await typeNoYear()
  // Back from the year to the month, then empty the month and the day
  for (const key of ['ArrowLeft', 'ArrowLeft', 'Backspace', 'ArrowRight', 'Backspace']) await page.keyboard.press(key)
  await box.getByRole('button', { name: 'Log call' }).click()
  const cleared = entries(page).filter({ hasText: 'No follow-up after all' })
  await expect(cleared).toHaveCount(1)
  await expect(cleared).not.toContainText('Follow up ')

  // Nor can an edit lose a saved follow-up this way: month and day kept, year removed
  await page.getByRole('button', { name: 'Edit activity: Half a date' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit activity' })
  await dialog.getByLabel('Follow up', { exact: true }).focus()
  for (const key of ['ArrowRight', 'ArrowRight', 'Backspace']) await page.keyboard.press(key)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Enter the whole date, or clear it.')).toBeVisible()
})

test('a year before 1900 is refused beside its field (R29)', async ({ page }) => {
  await openDeal(page, 'Annual support retainer')
  const box = logBox(page)
  await box.getByLabel('What happened?').fill('Wrong years')
  await box.getByLabel('When').fill('0026-03-02T09:15')
  await box.getByLabel('Follow up', { exact: true }).fill('0027-12-15')
  await box.getByRole('button', { name: 'Log call' }).click()
  await expect(box.getByText('Enter a four-digit year, 1900 or later.')).toHaveCount(2)
  await expect(entries(page).filter({ hasText: 'Wrong years' })).toHaveCount(0)
})

test('edit and delete, asking first (R31, R17)', async ({ page }) => {
  await openDeal(page, 'Annual support retainer')
  await timeline(page).getByRole('button', { name: 'Edit activity: Sent two retainer options' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit activity' })
  await dialog.getByLabel('What happened?').fill('Sent three retainer options')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(timeline(page)).toContainText('Sent three retainer options')

  await timeline(page).getByRole('button', { name: 'Delete activity: Sent three retainer options' }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete this activity?' })
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await expect(timeline(page)).toContainText('Sent three retainer options')
  await timeline(page).getByRole('button', { name: 'Delete activity: Sent three retainer options' }).click()
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(timeline(page)).not.toContainText('Sent three retainer options')
  await page.reload()
  await expect(timeline(page)).not.toContainText('Sent three retainer options')
})

test('a change of stage adds an entry that can only be deleted (R23, R31)', async ({ page }) => {
  await openDeal(page, 'CRM rollout')
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await choose(dialog, 'Stage', 'Negotiation')
  await dialog.getByRole('button', { name: 'Save' }).click()

  const entry = entries(page).first()
  await expect(entry).toContainText('Moved from Proposal to Negotiation')
  await expect(entry.getByRole('button', { name: /^Edit activity/ })).toHaveCount(0)
  await expect(entry.getByRole('button', { name: /^Delete activity/ })).toHaveCount(1)
})

test('a follow-up can be ticked done and unticked (R32)', async ({ page }) => {
  await openDeal(page, 'Brand refresh')
  const done = timeline(page).getByRole('checkbox', { name: 'Done: Send the revised quote' })
  const entry = entries(page).filter({ hasText: 'Send the revised quote' })
  await expect(done).not.toBeChecked()
  await expect(entry.getByText('Overdue')).toBeVisible()

  await done.check()
  await expect(entry.getByText('Overdue')).toHaveCount(0)
  await page.reload()
  await expect(done).toBeChecked()

  await done.uncheck()
  await expect(entry.getByText('Overdue')).toBeVisible()
})

test('an untouched time stays at now while the page is open, a chosen one stays put (R29)', async ({ page }) => {
  const day = 24 * 60 * 60 * 1000
  // Open the page "yesterday", then let a day go by
  await page.clock.install({ time: Date.now() - day })
  await openDeal(page, 'Annual support retainer')
  const box = logBox(page)
  const when = box.getByLabel('When')
  await box.getByLabel('What happened?').fill('Typed a day later')
  const today = new Date().toLocaleDateString('en-CA') // as 2026-12-08
  await expect(when).not.toHaveValue(new RegExp(`^${today}`))

  await page.clock.fastForward(day)
  await expect(when).toHaveValue(new RegExp(`^${today}`))
  await expect(box.getByLabel('What happened?')).toHaveValue('Typed a day later')
  await box.getByRole('button', { name: 'Log call' }).click()
  await expect(box.getByLabel('What happened?')).toHaveValue('')

  await when.fill('2026-03-02T09:15')
  await page.clock.fastForward(60_000)
  await expect(when).toHaveValue('2026-03-02T09:15')
})

test('an activity can be given an earlier time, but not a later one (R29, R31)', async ({ page }) => {
  await openDeal(page, 'Annual support retainer')
  const box = logBox(page)
  await box.getByLabel('What happened?').fill('Spoke last week')
  await box.getByLabel('When').fill('2026-03-02T09:15')
  await box.getByRole('button', { name: 'Log call' }).click()
  const entry = entries(page).filter({ hasText: 'Spoke last week' })
  await expect(entry).toContainText('Mar 2, 2026, 9:15 AM')

  await entry.getByRole('button', { name: 'Edit activity: Spoke last week' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit activity' })
  await expect(dialog.getByLabel('When')).toHaveValue('2026-03-02T09:15')
  // Saving without touching the time keeps it
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(entry).toContainText('Mar 2, 2026, 9:15 AM')

  await entry.getByRole('button', { name: 'Edit activity: Spoke last week' }).click()
  await dialog.getByLabel('When').fill('2026-04-05T16:40')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(entry).toContainText('Apr 5, 2026, 4:40 PM')

  await box.getByLabel('What happened?').fill('Not yet happened')
  await box.getByLabel('When').fill('2099-01-01T10:00')
  await box.getByRole('button', { name: 'Log call' }).click()
  await expect(box.getByText("This can't be in the future.")).toBeVisible()
  await expect(entries(page).filter({ hasText: 'Not yet happened' })).toHaveCount(0)
})
