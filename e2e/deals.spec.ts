import { choose, expect, firstColumn, row, test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.goto('/deals')
  await expect(page.getByText('45 deals')).toBeVisible()
})

test('add, search, edit and delete, still there after a reload (R4, R9, R13, R17)', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add deal' })
  await dialog.getByLabel('Name').fill('Loyalty app pilot')
  await choose(dialog, 'Organization', 'Orchard Retail')
  await choose(dialog, 'Main contact', 'Victor Hale')
  await dialog.getByLabel('Value (US$)').fill('23500')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  await page.getByRole('searchbox').fill('loyalty app')
  const added = row(page, 'Loyalty app pilot')
  await expect(added).toContainText('Victor Hale')
  await expect(added).toContainText('New')
  await expect(added).toContainText('$23,500')
  await expect(added).toContainText('10%')

  await page.getByRole('button', { name: 'Edit Loyalty app pilot' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit deal' })
  await choose(edit, 'Stage', 'Proposal')
  await expect(edit.getByLabel('Probability (%)')).toHaveValue('50')
  await edit.getByLabel('Probability (%)').fill('45')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(added).toContainText('Proposal')
  await expect(added).toContainText('45%')
  await page.reload()
  await expect(added).toContainText('45%')

  // The change of stage left an entry, which has to go before the deal can
  await page.getByRole('button', { name: 'Delete Loyalty app pilot' }).click()
  const blocked = page.getByRole('dialog', { name: "Can't delete yet" })
  await expect(blocked).toContainText('It has 1 activity. Delete it first.')
  await blocked.getByRole('button', { name: 'Delete activity: Moved from New to Proposal' }).click()
  await page.getByRole('dialog', { name: 'Delete this activity?' }).getByRole('button', { name: 'Delete', exact: true }).click()
  const confirm = page.getByRole('dialog', { name: 'Delete Loyalty app pilot?' })
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByText('No deals match your search.')).toBeVisible()
})

test('sorted by close date to start, late ones standing out (R7, R8, R24)', async ({ page }) => {
  const dates = async () =>
    (await page.locator('tbody tr td:nth-child(7)').allInnerTexts()).map((text) =>
      Date.parse(text.replace('Late', '')),
    )
  const ascending = await dates()
  expect(ascending).toEqual([...ascending].sort((a, b) => a - b))

  const late = page.locator('tbody tr', { has: page.getByText('Late', { exact: true }) })
  await expect(late).toHaveCount(4)
  await expect(late.first().locator('td').first()).toHaveCSS('background-color', 'rgb(253, 229, 235)')

  await page.getByRole('button', { name: 'Stage', exact: true }).click()
  const stages = await page.locator('tbody tr td:nth-child(4)').allInnerTexts()
  expect([...new Set(stages)]).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])

  await page.getByRole('button', { name: 'Value', exact: true }).click()
  expect((await firstColumn(page))[0]).toBe('Parent portal audit') // the smallest, $7,500
})

test('a deal for a new organization and contact, added from the form (R13)', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal' }).click()
  const deal = page.getByRole('dialog', { name: 'Add deal' })
  await deal.getByLabel('Name').fill('Studio website')

  await deal.getByRole('combobox', { name: 'Organization' }).fill('Quarry Lane Studio')
  await page.getByRole('option', { name: 'Add organization' }).click()
  const organization = page.getByRole('dialog', { name: 'Add organization' })
  await expect(organization.getByLabel('Name')).toHaveValue('Quarry Lane Studio')
  await organization.getByRole('button', { name: 'Save' }).click()
  await expect(organization).toBeHidden()
  await expect(deal.getByRole('combobox', { name: 'Organization' })).toHaveValue('Quarry Lane Studio')

  await deal.getByRole('combobox', { name: 'Main contact' }).fill('Noor Haas')
  await page.getByRole('option', { name: 'Add contact' }).click()
  const contact = page.getByRole('dialog', { name: 'Add contact' })
  await expect(contact.getByLabel('Name')).toHaveValue('Noor Haas')
  await expect(contact.getByRole('combobox', { name: 'Organization' })).toHaveValue('Quarry Lane Studio')
  await contact.getByRole('button', { name: 'Save' }).click()
  await expect(contact).toBeHidden()
  await expect(deal.getByRole('combobox', { name: 'Main contact' })).toHaveValue('Noor Haas')
  // Saving the contact must not have saved the half-filled deal
  await expect(deal).toBeVisible()

  await deal.getByLabel('Value (US$)').fill('12000')
  await deal.getByRole('button', { name: 'Save' }).click()
  await expect(deal).toBeHidden()

  await page.getByRole('link', { name: 'Studio website' }).click()
  await expect(page.getByRole('heading', { name: 'Studio website', level: 1 })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('$1,200') // expected revenue
  await page.getByRole('link', { name: 'Quarry Lane Studio' }).first().click()
  await expect(page.getByRole('region', { name: 'Contacts' })).toContainText('Noor Haas')
  await expect(page.getByRole('region', { name: 'Deals' })).toContainText('Studio website')
})

test('a contact added at another organization takes the deal there', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal' }).click()
  const deal = page.getByRole('dialog', { name: 'Add deal' })
  await choose(deal, 'Organization', 'Orchard Retail')
  await deal.getByRole('combobox', { name: 'Main contact' }).fill('Pat Moss')
  await page.getByRole('option', { name: 'Add contact' }).click()
  const contact = page.getByRole('dialog', { name: 'Add contact' })
  await choose(contact, 'Organization', 'Kestrel Freight')
  await contact.getByRole('button', { name: 'Save' }).click()
  await expect(contact).toBeHidden()

  await expect(deal.getByRole('combobox', { name: 'Organization' })).toHaveValue('Kestrel Freight')
  await expect(deal.getByRole('combobox', { name: 'Main contact' })).toHaveValue('Pat Moss')
})

test('a deal name over the limit is refused beside its field', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal' }).click()
  const deal = page.getByRole('dialog', { name: 'Add deal' })
  await deal.getByLabel('Name').fill('a'.repeat(201))
  await deal.getByRole('button', { name: 'Save' }).click()
  await expect(deal.getByText('Use 200 characters or fewer.')).toBeVisible()
})

test('a deal value over the limit is refused beside its field', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal' }).click()
  const deal = page.getByRole('dialog', { name: 'Add deal' })
  await deal.getByLabel('Value (US$)').fill('1000000000001')
  await deal.getByRole('button', { name: 'Save' }).click()
  await expect(deal.getByText('Use $1,000,000,000,000 or less.')).toBeVisible()
})

test('a year typed with two digits is refused beside the close date', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal' }).click()
  const deal = page.getByRole('dialog', { name: 'Add deal' })
  const close = deal.getByLabel('Expected close')
  await close.focus()
  await page.keyboard.type('121527')
  await expect(close).toHaveValue('0027-12-15')
  await deal.getByRole('button', { name: 'Save' }).click()
  await expect(deal.getByText('Enter a four-digit year, 1900 or later.')).toBeVisible()
})

test('error messages clear as the missing values are chosen', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal' }).click()
  const deal = page.getByRole('dialog', { name: 'Add deal' })
  await deal.getByRole('button', { name: 'Save' }).click()
  await expect(deal.getByText('Choose an organization.')).toBeVisible()

  await choose(deal, 'Organization', 'Orchard Retail')
  await expect(deal.getByText('Choose an organization.')).toHaveCount(0)
  await choose(deal, 'Main contact', 'Victor Hale')
  await expect(deal.getByText('Choose a contact.')).toHaveCount(0)
})

test('Escape closes only the form on top', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal' }).click()
  const deal = page.getByRole('dialog', { name: 'Add deal' })
  await deal.getByLabel('Name').fill('Half typed')
  await deal.getByRole('combobox', { name: 'Organization' }).click()
  await page.getByRole('option', { name: 'Add organization' }).click()
  await expect(page.getByRole('dialog', { name: 'Add organization' })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Add organization' })).toHaveCount(0)
  await expect(deal.getByLabel('Name')).toHaveValue('Half typed')
  await expect(deal.getByRole('combobox', { name: 'Organization' })).toBeFocused()
})

test('record pages link deals, organizations and contacts (R16)', async ({ page }) => {
  await page.getByRole('link', { name: 'Annual support retainer' }).click()
  const details = page.getByRole('region', { name: 'Details' })
  await expect(details).toContainText('$72,000')
  await expect(details).toContainText('$54,000') // 75% of it
  await expect(details).toContainText('Juniper Health')

  await details.getByRole('link', { name: 'Priya Raman' }).click()
  const deals = page.getByRole('region', { name: 'Deals' })
  await expect(deals.getByRole('link', { name: 'Annual support retainer' })).toBeVisible()
  await expect(deals.getByRole('link', { name: 'Staff app prototype' })).toBeVisible()
  await expect(deals).toContainText('Juniper Health')

  await page.getByRole('link', { name: 'Juniper Health' }).first().click()
  await expect(page.getByRole('region', { name: 'Deals' })).toContainText('Care pathway mapping')
})

test('a record that does not exist says so', async ({ page, expectedErrors }) => {
  expectedErrors.push(/status of 404/)
  await page.goto('/deals/9999')
  await expect(page.getByRole('heading', { name: "This deal doesn't exist" })).toBeVisible()
  // Too big to be any record's number
  await page.goto('/deals/99999999999999999999')
  await expect(page.getByRole('heading', { name: "This deal doesn't exist" })).toBeVisible()
})
