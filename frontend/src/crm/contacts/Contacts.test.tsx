import { screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { activity, contact, fakeApi, organization, renderApp } from '../../test-utils'

const JANE = contact()
const SAM = contact({
  id: 2,
  name: 'Sam Lee',
  status: 'lead',
  organization_id: 2,
  organization_name: 'Contoso',
  email: 'sam@contoso.example',
})
const ORGANIZATIONS = [organization(), organization({ id: 2, name: 'Contoso' })]

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)

describe('the contacts table', () => {
  test('lists contacts with their organization and status (R7)', async () => {
    fakeApi({ 'GET /contacts': [JANE, SAM] })
    renderApp('/contacts')

    expect(await screen.findByRole('link', { name: 'Jane Okafor' })).toHaveAttribute('href', '/contacts/1')
    expect(screen.getByRole('link', { name: 'Contoso' })).toHaveAttribute('href', '/organizations/2')
    expect(names()).toEqual(['Jane Okafor', 'Sam Lee'])
  })

  test('filters by status, and All shows everyone again (R10)', async () => {
    fakeApi({ 'GET /contacts': [JANE, SAM] })
    const user = renderApp('/contacts')
    await screen.findByText('Sam Lee')

    const filter = screen.getByRole('group', { name: 'Filter by status' })
    await user.click(within(filter).getByRole('button', { name: 'Lead' }))
    expect(names()).toEqual(['Sam Lee'])
    expect(within(filter).getByRole('button', { name: 'Lead' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(within(filter).getByRole('button', { name: 'All' }))
    expect(names()).toEqual(['Jane Okafor', 'Sam Lee'])
  })

  test('statuses sort as lead, qualified, customer (R8)', async () => {
    fakeApi({ 'GET /contacts': [JANE, SAM] })
    const user = renderApp('/contacts')
    await screen.findByText('Sam Lee')

    await user.click(screen.getByRole('button', { name: 'Status' }))
    expect(names()).toEqual(['Sam Lee', 'Jane Okafor'])
  })

  test('search looks through the status as it is written', async () => {
    fakeApi({ 'GET /contacts': [JANE, SAM] })
    const user = renderApp('/contacts')
    await screen.findByText('Sam Lee')

    await user.type(screen.getByRole('searchbox', { name: 'Search contacts' }), 'customer')
    expect(names()).toEqual(['Jane Okafor'])
  })
})

describe('adding, editing and deleting', () => {
  test('adds a contact at an organization, as a lead unless told otherwise (R12)', async () => {
    let rows = [JANE]
    const api = fakeApi({
      'GET /contacts': () => rows,
      'GET /organizations': ORGANIZATIONS,
      'POST /contacts': (body) => {
        const added = contact({ ...(body as object), id: 5, organization_name: 'Contoso' })
        rows = [...rows, added]
        return added
      },
    })
    const user = renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'Add contact' }))

    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
    expect(screen.getByText('Choose an organization.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Name'), 'Alex Rivera')
    await user.click(screen.getByRole('combobox', { name: 'Organization' }))
    await user.click(await screen.findByRole('option', { name: 'Contoso' }))
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Lead')
    await user.type(screen.getByLabelText('Email'), 'alex@contoso.example')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('link', { name: 'Alex Rivera' })).toBeInTheDocument()
    expect(api.sent('POST', '/contacts')[0].body).toEqual({
      name: 'Alex Rivera',
      organization_id: 2,
      status: 'lead',
      email: 'alex@contoso.example',
      phone: '',
      job_title: '',
    })
  })

  test('the organization list can be searched, and says when nothing matches', async () => {
    fakeApi({ 'GET /contacts': [], 'GET /organizations': ORGANIZATIONS })
    const user = renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'Add contact' }))

    await user.type(await screen.findByRole('combobox', { name: 'Organization' }), 'cont')
    expect(await screen.findByRole('option', { name: 'Contoso' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Northwind Logistics' })).not.toBeInTheDocument()

    await user.keyboard('xyz')
    expect(await screen.findByText('No matches')).toBeInTheDocument()
  })

  test('edits a contact, changing status and organization (R12)', async () => {
    const api = fakeApi({
      'GET /contacts': [SAM],
      'GET /organizations': ORGANIZATIONS,
      'PUT /contacts/2': SAM,
    })
    const user = renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'Edit Sam Lee' }))

    expect(screen.getByLabelText('Name')).toHaveValue('Sam Lee')
    await user.click(screen.getByRole('combobox', { name: 'Status' }))
    await user.click(await screen.findByRole('option', { name: 'Customer' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByRole('table')
    expect(api.sent('PUT', '/contacts/2')[0].body).toMatchObject({
      name: 'Sam Lee',
      organization_id: 2,
      status: 'customer',
    })
  })

  test('a contact with activities can’t be deleted until they go, and each can be deleted from the list (R18)', async () => {
    let activities = [activity({ id: 9, description: 'Sent the quote' })]
    const api = fakeApi({
      'GET /contacts': [JANE],
      'GET /contacts/1': () => ({
        ...JANE,
        deals: [],
        activities,
        delete_refusal: activities.length ? "Jane Okafor can't be deleted yet. It has 1 activity." : null,
      }),
      'DELETE /activities/9': () => {
        activities = []
      },
    })
    const user = renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'Delete Jane Okafor' }))

    const blocked = await screen.findByRole('dialog', { name: "Can't delete yet" })
    expect(within(blocked).getByText(/Sent the quote/)).toBeInTheDocument()
    await user.click(within(blocked).getByRole('button', { name: 'Delete activity: Sent the quote' }))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('dialog', { name: 'Delete Jane Okafor?' })).toBeInTheDocument()
    expect(api.sent('DELETE', '/activities/9')).toHaveLength(1)
  })

  test('a deal’s entries on a contact’s timeline are not what blocks the delete', async () => {
    fakeApi({
      'GET /contacts': [JANE],
      'GET /contacts/1': {
        ...JANE,
        deals: [],
        activities: [activity({ id: 1, contact_id: null, deal_id: 4, deal_name: 'Portal', description: 'On a deal' })],
        delete_refusal: null,
      },
    })
    const user = renderApp('/contacts')
    await user.click(await screen.findByRole('button', { name: 'Delete Jane Okafor' }))

    expect(await screen.findByRole('dialog', { name: 'Delete Jane Okafor?' })).toBeInTheDocument()
    expect(screen.queryByText(/On a deal/)).not.toBeInTheDocument()
  })
})
