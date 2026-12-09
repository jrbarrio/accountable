import { screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { contact, deal, fakeApi, organization, refusal, renderApp } from '../../test-utils'

const NORTHWIND = organization()
const CONTOSO = organization({
  id: 2,
  name: 'Contoso',
  industry: 'Software',
  website: '',
  contact_count: 3,
  open_deals: 0,
  open_value: 0,
})

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)

const detail = (about: object = {}) => ({ ...CONTOSO, contacts: [], deals: [], delete_refusal: null, ...about })

describe('the organizations table', () => {
  test('lists each organization with its figures (R7)', async () => {
    fakeApi({ 'GET /organizations': [NORTHWIND, CONTOSO] })
    renderApp('/organizations')

    expect(await screen.findByRole('link', { name: 'Northwind Logistics' })).toHaveAttribute('href', '/organizations/1')
    expect(screen.getByText('$20,000')).toBeInTheDocument()
    expect(screen.getByText('2 organizations')).toBeInTheDocument()
  })

  test('search narrows the list, and says when nothing matches (R7)', async () => {
    fakeApi({ 'GET /organizations': [NORTHWIND, CONTOSO] })
    const user = renderApp('/organizations')
    await screen.findByText('Contoso')

    await user.type(screen.getByRole('searchbox', { name: 'Search organizations' }), 'SOFT')
    expect(names()).toEqual(['Contoso'])
    expect(screen.getByText('1 of 2 organizations')).toBeInTheDocument()

    await user.clear(screen.getByRole('searchbox'))
    await user.type(screen.getByRole('searchbox'), 'nothing like this')
    expect(screen.getByText('No organizations match your search.')).toBeInTheDocument()
  })

  test('a heading sorts, and a second click reverses (R8)', async () => {
    fakeApi({ 'GET /organizations': [NORTHWIND, CONTOSO] })
    const user = renderApp('/organizations')
    await screen.findByText('Contoso')
    expect(names()).toEqual(['Contoso', 'Northwind Logistics'])

    await user.click(screen.getByRole('button', { name: 'Contacts' }))
    expect(names()).toEqual(['Northwind Logistics', 'Contoso'])
    expect(screen.getByRole('columnheader', { name: 'Contacts' })).toHaveAttribute('aria-sort', 'ascending')

    await user.click(screen.getByRole('button', { name: 'Contacts' }))
    expect(names()).toEqual(['Contoso', 'Northwind Logistics'])
    expect(screen.getByRole('columnheader', { name: 'Contacts' })).toHaveAttribute('aria-sort', 'descending')
  })

  test('clicking a row opens the organization', async () => {
    fakeApi({ 'GET /organizations': [NORTHWIND], 'GET /organizations/1': detail({ ...NORTHWIND }) })
    const user = renderApp('/organizations')

    await user.click(await screen.findByText('Logistics'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Northwind Logistics' })).toBeInTheDocument()
  })

  test('says so when there are none, or when it cannot load', async () => {
    fakeApi({ 'GET /organizations': [] })
    renderApp('/organizations')
    expect(await screen.findByText('No organizations yet. Add your first organization.')).toBeInTheDocument()
  })

  test('says so when the list cannot load', async () => {
    fakeApi({ 'GET /organizations': refusal(500, 'Broken.') })
    renderApp('/organizations')
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load organizations")
  })
})

describe('adding, editing and deleting', () => {
  test('adds an organization, which then shows in the table (R9, R11)', async () => {
    let rows = [NORTHWIND]
    const api = fakeApi({
      'GET /organizations': () => rows,
      'POST /organizations': (body) => {
        const added = organization({ ...(body as object), id: 3, contact_count: 0, open_deals: 0, open_value: 0 })
        rows = [...rows, added]
        return added
      },
    })
    const user = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'Add organization' }))

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(api.sent('POST', '/organizations')).toHaveLength(0)

    await user.type(screen.getByLabelText('Name'), 'Acme Freight')
    await user.type(screen.getByLabelText('Industry'), 'Freight')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('link', { name: 'Acme Freight' })).toBeInTheDocument()
    expect(api.sent('POST', '/organizations')[0].body).toEqual({
      name: 'Acme Freight',
      website: '',
      industry: 'Freight',
      notes: '',
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  test('refuses text over the limit beside its field (R11)', async () => {
    fakeApi({ 'GET /organizations': [] })
    const user = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'Add organization' }))

    await user.click(screen.getByLabelText('Name'))
    await user.paste('x'.repeat(201))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Use 200 characters or fewer.')).toBeInTheDocument()
  })

  test('edits an organization, starting from what it has (R9)', async () => {
    const api = fakeApi({ 'GET /organizations': [NORTHWIND, CONTOSO], 'PUT /organizations/2': CONTOSO })
    const user = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'Edit Contoso' }))

    expect(screen.getByRole('dialog', { name: 'Edit organization' })).toBeInTheDocument()
    expect(screen.getByLabelText('Industry')).toHaveValue('Software')
    await user.clear(screen.getByLabelText('Industry'))
    await user.type(screen.getByLabelText('Industry'), 'Cloud')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByRole('table')
    expect(api.sent('PUT', '/organizations/2')[0].body).toEqual({
      name: 'Contoso',
      website: '',
      industry: 'Cloud',
      notes: 'Our first customer.',
    })
  })

  test('shows why a save was refused, in the backend’s words', async () => {
    fakeApi({
      'GET /organizations': [CONTOSO],
      'PUT /organizations/2': refusal(409, 'That name is taken.'),
    })
    const user = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'Edit Contoso' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('That name is taken.')
  })

  test('asks before deleting, then deletes (R17)', async () => {
    let rows = [NORTHWIND, CONTOSO]
    const api = fakeApi({
      'GET /organizations': () => rows,
      'GET /organizations/2': detail(),
      'DELETE /organizations/2': () => {
        rows = [NORTHWIND]
      },
    })
    const user = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'Delete Contoso' }))

    expect(await screen.findByRole('dialog', { name: 'Delete Contoso?' })).toHaveTextContent("This can't be undone.")
    expect(api.sent('DELETE', '/organizations/2')).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    await screen.findByText('1 organization')
    expect(names()).toEqual(['Northwind Logistics'])
  })

  test('refuses while records are linked, and lists them (R18)', async () => {
    fakeApi({
      'GET /organizations': [CONTOSO],
      'GET /organizations/2': detail({
        delete_refusal: "Contoso can't be deleted yet. It has 1 contact and 1 deal. Move or delete them first.",
        contacts: [contact({ id: 7, name: 'Sam Lee' })],
        deals: [deal({ id: 8, name: 'Portal' })],
      }),
    })
    const user = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'Delete Contoso' }))

    const dialog = await screen.findByRole('dialog', { name: "Can't delete yet" })
    expect(dialog).toHaveTextContent('It has 1 contact and 1 deal.')
    expect(within(dialog).getByRole('link', { name: 'Sam Lee' })).toHaveAttribute('href', '/contacts/7')
    expect(within(dialog).getByRole('link', { name: 'Portal' })).toHaveAttribute('href', '/deals/8')
    expect(within(dialog).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()

    await user.click(within(dialog).getByText('Close'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  test('says why a delete failed', async () => {
    fakeApi({
      'GET /organizations': [CONTOSO],
      'GET /organizations/2': detail(),
      'DELETE /organizations/2': refusal(409, 'Something was added meanwhile.'),
    })
    const user = renderApp('/organizations')
    await user.click(await screen.findByRole('button', { name: 'Delete Contoso' }))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Something was added meanwhile.')
  })
})
