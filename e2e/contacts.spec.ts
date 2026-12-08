import { choose, expect, firstColumn, REFUSED, row, test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.goto('/contacts')
  await expect(page.getByText('35 contacts')).toBeVisible()
})

test('add, search, edit and delete, still there after a reload (R4, R9, R12, R17)', async ({ page }) => {
  await page.getByRole('button', { name: 'Add contact' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Enter a name.')).toBeVisible()
  await expect(dialog.getByText('Choose an organization.')).toBeVisible()

  await dialog.getByLabel('Name').fill('Robin Vale')
  await choose(dialog, 'Organization', 'Foxglove Trust')
  await expect(dialog.getByRole('combobox', { name: 'Status' })).toHaveText('Lead')
  await dialog.getByLabel('Job title').fill('Chair of trustees')
  await dialog.getByLabel('Email').fill('robin@foxglovetrust.example')
  await dialog.getByLabel('Phone').fill('(415) 555-0199')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  await page.getByRole('searchbox').fill('trustees')
  expect(await firstColumn(page)).toEqual(['Robin Vale'])

  await page.getByRole('button', { name: 'Edit Robin Vale' }).click()
  await choose(dialog, 'Status', 'Customer')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(row(page, 'Robin Vale')).toContainText('Customer')
  await page.reload()
  await expect(row(page, 'Robin Vale')).toContainText('Customer')

  await page.getByRole('button', { name: 'Delete Robin Vale' }).click()
  await expect(dialog).toContainText('Delete Robin Vale?')
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByText('No contacts match your search.')).toBeVisible()
})

test('text over the limit is refused beside its field', async ({ page }) => {
  await page.getByRole('button', { name: 'Add contact' }).click()
  const dialog = page.getByRole('dialog')
  for (const label of ['Name', 'Job title', 'Email', 'Phone']) await dialog.getByLabel(label).fill('a'.repeat(201))
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Use 200 characters or fewer.')).toHaveCount(4)
})

test('filter by status, and statuses sort in their own order (R8, R10)', async ({ page }) => {
  const filter = page.getByRole('group', { name: 'Filter by status' })
  await filter.getByRole('button', { name: 'Lead' }).click()
  await expect(page.getByText('8 of 35 contacts')).toBeVisible()
  const statuses = page.locator('tbody tr td:nth-child(6)')
  expect(new Set(await statuses.allInnerTexts())).toEqual(new Set(['Lead']))

  await page.reload()
  await expect(filter.getByRole('button', { name: 'Lead' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('8 of 35 contacts')).toBeVisible()

  await filter.getByRole('button', { name: 'All' }).click()
  await page.getByRole('button', { name: 'Status', exact: true }).click()
  const inOrder = await statuses.allInnerTexts()
  expect([...new Set(inOrder)]).toEqual(['Lead', 'Qualified', 'Customer'])
})

test('the contact page shows the organization (R16)', async ({ page }) => {
  await page.getByRole('link', { name: 'Priya Raman' }).click()
  await expect(page.getByRole('heading', { name: 'Priya Raman', level: 1 })).toBeVisible()
  await expect(page.getByText('Programme director at Juniper Health')).toBeVisible()
  await page.getByRole('link', { name: 'Juniper Health' }).first().click()
  await expect(page.getByRole('heading', { name: 'Juniper Health', level: 1 })).toBeVisible()
})

test('a contact with open deals cannot change organization (R15)', async ({ page, expectedErrors }) => {
  expectedErrors.push(REFUSED)
  await page.getByRole('button', { name: 'Edit Priya Raman' }).click()
  const dialog = page.getByRole('dialog')
  await choose(dialog, 'Organization', 'Foxglove Trust')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByRole('alert')).toHaveText(
    'Priya Raman is the main contact on 1 open deal. Give that deal another contact first.',
  )
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(row(page, 'Priya Raman')).toContainText('Juniper Health')
})

test('a contact with deals or activities cannot be deleted (R18)', async ({ page }) => {
  await page.getByRole('button', { name: 'Delete Priya Raman' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(
    "Priya Raman can't be deleted yet. They have 2 deals and 1 activity. Move or delete those first.",
  )
  await expect(dialog.getByRole('link', { name: 'Annual support retainer' })).toBeVisible()

  // An activity can be cleared from here, after being asked
  await dialog.getByRole('button', { name: 'Delete activity: Call back about support hours' }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete this activity?' })
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(dialog).toContainText('They have 2 deals. Move or delete those first.')
})
