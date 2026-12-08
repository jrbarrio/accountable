import { expect, firstColumn, row, test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.goto('/organizations')
  await expect(page.getByText('12 organizations')).toBeVisible()
})

test('add, search, edit and delete, still there after a reload (R4, R9, R11, R17)', async ({ page }) => {
  await page.getByRole('button', { name: 'Add organization' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Enter a name.')).toBeVisible()
  await dialog.getByLabel('Name').fill('Quarry Lane Studio')
  await dialog.getByLabel('Industry').fill('Design')
  await dialog.getByLabel('Website').fill('quarrylane.example')
  await dialog.getByLabel('Notes').fill('Met at a trade show.')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  const search = page.getByRole('searchbox', { name: 'Search organizations' })
  await search.fill('QUARRY')
  await expect(page.getByText('1 of 13 organizations')).toBeVisible()
  expect(await firstColumn(page)).toEqual(['Quarry Lane Studio'])

  await page.getByRole('button', { name: 'Edit Quarry Lane Studio' }).click()
  await dialog.getByLabel('Industry').fill('Architecture')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(row(page, 'Quarry Lane Studio')).toContainText('Architecture')

  await page.reload()
  await expect(search).toHaveValue('QUARRY')
  await expect(row(page, 'Quarry Lane Studio')).toContainText('Architecture')

  await page.getByRole('button', { name: 'Delete Quarry Lane Studio' }).click()
  await expect(dialog).toContainText("Delete Quarry Lane Studio?")
  await expect(dialog).toContainText("This can't be undone.")
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(row(page, 'Quarry Lane Studio')).toBeVisible()
  await page.getByRole('button', { name: 'Delete Quarry Lane Studio' }).click()
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByText('No organizations match your search.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('0 of 12 organizations')).toBeVisible()
})

test('text over the limit is refused beside its field', async ({ page }) => {
  await page.getByRole('button', { name: 'Add organization' }).click()
  const dialog = page.getByRole('dialog')
  for (const label of ['Name', 'Industry', 'Website']) await dialog.getByLabel(label).fill('a'.repeat(201))
  await dialog.getByLabel('Notes').fill('a'.repeat(5001))
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Use 200 characters or fewer.')).toHaveCount(3)
  await expect(dialog.getByText('Use 5,000 characters or fewer.')).toBeVisible()
})

test('headings sort, and the view survives Back (R7, R8)', async ({ page }) => {
  const names = await firstColumn(page)
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))

  await page.getByRole('button', { name: 'Name', exact: true }).click()
  expect(await firstColumn(page)).toEqual([...names].reverse())

  await page.getByRole('button', { name: 'Open value' }).click()
  const values = async () =>
    (await page.locator('tbody tr td:nth-child(6)').allInnerTexts()).map((v) => Number(v.replace(/\D/g, '')))
  const ascending = await values()
  expect(ascending).toEqual([...ascending].sort((a, b) => a - b))
  await page.getByRole('button', { name: 'Open value' }).click()
  expect(await values()).toEqual([...ascending].reverse())

  // Search looks through every column
  await page.getByRole('searchbox').fill('healthcare')
  expect(await firstColumn(page)).toEqual(['Juniper Health'])

  await page.getByRole('link', { name: 'Juniper Health' }).click()
  await expect(page.getByRole('heading', { name: 'Juniper Health', level: 1 })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('searchbox')).toHaveValue('healthcare')
  expect(page.url()).toContain('sort=open_value&dir=desc')
})

test('a delete is refused while records are linked, listing them (R18)', async ({ page }) => {
  await page.getByRole('button', { name: 'Delete Juniper Health' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(
    "Juniper Health can't be deleted yet. It has 4 contacts and 4 deals. Move or delete them first.",
  )
  await expect(dialog.getByRole('button', { name: 'Delete', exact: true })).toHaveCount(0)
  await dialog.getByRole('link', { name: 'Priya Raman' }).click()
  await expect(page.getByRole('heading', { name: 'Priya Raman', level: 1 })).toBeVisible()
})

test('a record page shows its contacts and adds one for that organization (R16)', async ({ page }) => {
  await page.getByRole('link', { name: 'Foxglove Trust' }).click()
  await expect(page.getByText('No contacts yet.')).toBeVisible()

  await page.getByRole('button', { name: 'Add contact' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('combobox', { name: 'Organization' })).toHaveValue('Foxglove Trust')
  await dialog.getByLabel('Name').fill('Robin Vale')
  await dialog.getByRole('button', { name: 'Save' }).click()

  await expect(page.getByRole('region', { name: 'Contacts' }).getByRole('link', { name: 'Robin Vale' })).toBeVisible()
})
