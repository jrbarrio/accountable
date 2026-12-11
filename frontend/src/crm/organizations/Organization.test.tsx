import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { contact, deal, fakeApi, organization, refusal, renderApp } from '../../test-utils'

const detail = (about: object = {}) => ({
  ...organization(),
  contacts: [contact({ id: 3, name: 'Jane Okafor', job_title: 'Operations director' })],
  deals: [deal({ id: 4, name: 'Website rebuild' })],
  delete_refusal: null,
  ...about,
})

const section = (name: string) => screen.getByRole('region', { name })

describe('an organization’s page (R16)', () => {
  test('shows its details, contacts and deals', async () => {
    fakeApi({ 'GET /organizations/1': detail() })
    renderApp('/organizations/1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Northwind Logistics' })).toBeInTheDocument()
    expect(within(section('Details')).getByRole('link', { name: 'northwind.example' })).toHaveAttribute(
      'href',
      'https://northwind.example',
    )
    expect(within(section('Details')).getByText('Our first customer.')).toBeInTheDocument()
    expect(within(section('Contacts')).getByRole('link', { name: 'Jane Okafor' })).toHaveAttribute(
      'href',
      '/contacts/3',
    )
    expect(within(section('Contacts')).getByText('Customer')).toBeInTheDocument()
    expect(within(section('Deals')).getByRole('link', { name: 'Website rebuild' })).toHaveAttribute('href', '/deals/4')
    expect(within(section('Deals')).getByText('Proposal')).toBeInTheDocument()
  })

  test('ends its details with who added it and who last changed it (R45)', async () => {
    fakeApi({
      'GET /organizations/1': detail({ added_by: 'jane.okafor@acme.example', changed_by: 'sam_lee@acme.example' }),
    })
    renderApp('/organizations/1')

    const details = await screen.findByRole('region', { name: 'Details' })
    const rows = within(details)
      .getAllByRole('term')
      .map((term) => term.parentElement!.textContent)
    expect(rows.slice(-2)).toEqual(['Added byJane Okafor', 'Last changed bySam Lee'])
  })

  test('keeps a website that already has its scheme, and dashes what is empty', async () => {
    fakeApi({ 'GET /organizations/1': detail({ website: 'http://plain.example', industry: '', notes: '' }) })
    renderApp('/organizations/1')

    const link = await screen.findByRole('link', { name: 'http://plain.example' })
    expect(link).toHaveAttribute('href', 'http://plain.example')
    expect(within(section('Details')).getAllByText('–')).toHaveLength(2)
  })

  test('says so when it has no contacts or deals', async () => {
    fakeApi({ 'GET /organizations/1': detail({ contacts: [], deals: [] }) })
    renderApp('/organizations/1')

    expect(await screen.findByText('No contacts yet.')).toBeInTheDocument()
    expect(screen.getByText('No deals yet.')).toBeInTheDocument()
  })

  test('adds a contact or a deal for this organization', async () => {
    fakeApi({ 'GET /organizations/1': detail(), 'GET /organizations': [organization()] })
    const user = renderApp('/organizations/1')

    await user.click(await screen.findByRole('button', { name: 'Add contact' }))
    expect(screen.getByRole('dialog', { name: 'Add contact' })).toBeInTheDocument()
    expect(await screen.findByRole('combobox', { name: 'Organization' })).toHaveValue('Northwind Logistics')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await user.click(screen.getByRole('button', { name: 'Add deal' }))
    expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeInTheDocument()
    expect(await screen.findByRole('combobox', { name: 'Organization' })).toHaveValue('Northwind Logistics')
  })

  test('Escape closes a picker’s list, then the form, and never empties the picker', async () => {
    fakeApi({ 'GET /organizations/1': detail(), 'GET /organizations': [organization()] })
    const user = renderApp('/organizations/1')

    await user.click(await screen.findByRole('button', { name: 'Add contact' }))
    const picker = await screen.findByRole('combobox', { name: 'Organization' })
    await user.click(picker)
    expect(await screen.findByRole('listbox')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
    expect(picker).toHaveValue('Northwind Logistics')

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  test('edits the organization from its page', async () => {
    const api = fakeApi({ 'GET /organizations/1': detail(), 'PUT /organizations/1': organization() })
    const user = renderApp('/organizations/1')

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    await user.type(screen.getByLabelText('Notes'), ' Renewal due.')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByRole('heading', { level: 1, name: 'Northwind Logistics' })
    expect(api.sent('PUT', '/organizations/1')[0].body).toMatchObject({ notes: 'Our first customer. Renewal due.' })
  })

  test('deleting returns to the list (R17)', async () => {
    fakeApi({
      'GET /organizations/1': detail({ contacts: [], deals: [] }),
      'DELETE /organizations/1': undefined,
      'GET /organizations': [],
    })
    const user = renderApp('/organizations/1')

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Organizations' })).toBeInTheDocument()
  })

  test('says so when the organization does not exist', async () => {
    fakeApi({})
    renderApp('/organizations/99')
    expect(await screen.findByRole('heading', { name: "This organization doesn't exist" })).toBeInTheDocument()
  })

  test('says so for an address that is not a record number', async () => {
    fakeApi({})
    renderApp('/organizations/abc')
    expect(await screen.findByRole('heading', { name: "This organization doesn't exist" })).toBeInTheDocument()
  })

  test('says so when it cannot be loaded', async () => {
    fakeApi({ 'GET /organizations/1': refusal(500, 'Broken.') })
    renderApp('/organizations/1')
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load this organization")
  })
})
