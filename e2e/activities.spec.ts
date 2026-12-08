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
