import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { addDays, today } from '../../shared/format'
import { contact, deal, fakeApi, organization, renderApp } from '../../test-utils'

const WEBSITE = deal()
const LATE = deal({
  id: 2,
  name: 'Booking portal',
  organization_id: 2,
  organization_name: 'Contoso',
  contact_id: 2,
  contact_name: 'Sam Lee',
  stage: 'new',
  value: 5000,
  probability: 10,
  close_date: '2026-11-20',
  is_late: true,
})
const WON = deal({ id: 3, name: 'Old project', stage: 'won', value: 90000, probability: 100, close_date: '2026-10-01' })

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)

describe('the deals table', () => {
  test('lists deals soonest-closing first, with late ones flagged (R24)', async () => {
    fakeApi({ 'GET /deals': [WEBSITE, LATE, WON] })
    renderApp('/deals')

    expect(await screen.findByRole('link', { name: 'Website rebuild' })).toHaveAttribute('href', '/deals/1')
    expect(names()).toEqual(['Old project', 'Booking portal', 'Website rebuild'])
    const late = screen.getByRole('row', { name: /Booking portal/ })
    expect(within(late).getByText('Late')).toBeInTheDocument()
    expect(within(late).getByRole('link', { name: 'Contoso' })).toHaveAttribute('href', '/organizations/2')
    expect(within(late).getByRole('link', { name: 'Sam Lee' })).toHaveAttribute('href', '/contacts/2')
    expect(screen.getAllByText('Late')).toHaveLength(1)
  })

  test('stages sort in pipeline order, not alphabetically (R8)', async () => {
    fakeApi({ 'GET /deals': [WEBSITE, LATE, WON] })
    const user = renderApp('/deals')
    await screen.findByText('Old project')

    await user.click(screen.getByRole('button', { name: 'Stage' }))
    expect(names()).toEqual(['Booking portal', 'Website rebuild', 'Old project'])
    await user.click(screen.getByRole('button', { name: 'Stage' }))
    expect(names()).toEqual(['Old project', 'Website rebuild', 'Booking portal'])
  })

  test('search matches the figures as they are shown, and the Late flag', async () => {
    fakeApi({ 'GET /deals': [WEBSITE, LATE, WON] })
    const user = renderApp('/deals')
    await screen.findByText('Old project')

    await user.type(screen.getByRole('searchbox', { name: 'Search deals' }), '$90,000')
    expect(names()).toEqual(['Old project'])
    await user.clear(screen.getByRole('searchbox'))
    await user.type(screen.getByRole('searchbox'), 'late')
    expect(names()).toEqual(['Booking portal'])
  })

  test('edits a deal, sending its stage, probability and date as they stand (R9)', async () => {
    const api = fakeApi({
      'GET /deals': [WEBSITE],
      'GET /organizations': [organization()],
      'GET /contacts': [contact()],
      'PUT /deals/1': WEBSITE,
    })
    const user = renderApp('/deals')
    await user.click(await screen.findByRole('button', { name: 'Edit Website rebuild' }))

    expect(await screen.findByRole('combobox', { name: 'Stage' })).toHaveTextContent('Proposal')
    await user.clear(screen.getByLabelText('Value (US$)'))
    await user.type(screen.getByLabelText('Value (US$)'), '25000')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(api.sent('PUT', '/deals/1')).toHaveLength(1))
    expect(api.sent('PUT', '/deals/1')[0].body).toEqual({
      name: 'Website rebuild',
      organization_id: 1,
      contact_id: 1,
      stage: 'proposal',
      value: 25000,
      probability: 50,
      close_date: '2027-01-15',
    })
  })

  test('deletes a deal after asking (R17)', async () => {
    let rows = [WEBSITE, WON]
    fakeApi({
      'GET /deals': () => rows,
      'GET /deals/3': { ...WON, activities: [], delete_refusal: null },
      'DELETE /deals/3': () => {
        rows = [WEBSITE]
      },
    })
    const user = renderApp('/deals')
    await user.click(await screen.findByRole('button', { name: 'Delete Old project' }))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))

    await screen.findByText('1 deal')
    expect(names()).toEqual(['Website rebuild'])
  })
})

describe('adding a deal (R13)', () => {
  const ORGANIZATIONS = [organization(), organization({ id: 2, name: 'Contoso' })]
  const CONTACTS = [contact(), contact({ id: 2, name: 'Sam Lee', organization_id: 2, organization_name: 'Contoso' })]

  test('picks an organization and one of its people, and saves at New', async () => {
    const api = fakeApi({
      'GET /deals': [],
      'GET /organizations': ORGANIZATIONS,
      'GET /contacts': CONTACTS,
      'POST /deals': WEBSITE,
    })
    const user = renderApp('/deals')
    await user.click(await screen.findByRole('button', { name: 'Add deal' }))

    await user.type(await screen.findByLabelText('Name'), 'Route study')
    await user.click(screen.getByRole('combobox', { name: 'Organization' }))
    await user.click(await screen.findByRole('option', { name: 'Contoso' }))
    expect(screen.getByRole('combobox', { name: 'Main contact' })).toBeEnabled()
    await user.click(screen.getByRole('combobox', { name: 'Main contact' }))
    expect(screen.queryByRole('option', { name: 'Jane Okafor' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('option', { name: 'Sam Lee' }))
    await user.type(screen.getByLabelText('Value (US$)'), '12000')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(api.sent('POST', '/deals')).toHaveLength(1))
    expect(api.sent('POST', '/deals')[0].body).toEqual({
      name: 'Route study',
      organization_id: 2,
      contact_id: 2,
      stage: 'new',
      value: 12000,
      probability: 10,
      close_date: addDays(today(), 30),
    })
  })

  test('changing the organization clears the contact, which belongs to the old one', async () => {
    fakeApi({ 'GET /deals': [], 'GET /organizations': ORGANIZATIONS, 'GET /contacts': CONTACTS })
    const user = renderApp('/deals')
    await user.click(await screen.findByRole('button', { name: 'Add deal' }))

    await user.click(await screen.findByRole('combobox', { name: 'Organization' }))
    await user.click(await screen.findByRole('option', { name: 'Contoso' }))
    await user.click(screen.getByRole('combobox', { name: 'Main contact' }))
    await user.click(await screen.findByRole('option', { name: 'Sam Lee' }))
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveValue('Sam Lee'))

    await user.click(screen.getByRole('combobox', { name: 'Organization' }))
    await user.click(await screen.findByRole('option', { name: 'Northwind Logistics' }))
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveValue(''))
  })

  test('a new organization and contact can be added from inside the form (R13)', async () => {
    let organizations = ORGANIZATIONS
    let contacts = CONTACTS
    const api = fakeApi({
      'GET /deals': [],
      'GET /organizations': () => organizations,
      'GET /contacts': () => contacts,
      'POST /organizations': (body) => {
        const added = organization({ ...(body as object), id: 3 })
        organizations = [...organizations, added]
        return added
      },
      'POST /contacts': (body) => {
        const added = contact({ ...(body as object), id: 4, organization_name: 'Newco' })
        contacts = [...contacts, added]
        return added
      },
      'POST /deals': WEBSITE,
    })
    const user = renderApp('/deals')
    await user.click(await screen.findByRole('button', { name: 'Add deal' }))

    // The typed name goes into the new organization's form
    await user.type(await screen.findByRole('combobox', { name: 'Organization' }), 'Newco')
    await user.click(await screen.findByRole('option', { name: 'Add organization' }))
    const organizationDialog = await screen.findByRole('dialog', { name: 'Add organization' })
    expect(within(organizationDialog).getByLabelText('Name')).toHaveValue('Newco')
    await user.click(within(organizationDialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add organization' })).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveValue('Newco'))

    // And the contact is offered only once there is an organization to put them in
    await user.type(screen.getByRole('combobox', { name: 'Main contact' }), 'Pat Doe')
    await user.click(await screen.findByRole('option', { name: 'Add contact' }))
    const contactDialog = await screen.findByRole('dialog', { name: 'Add contact' })
    expect(within(contactDialog).getByLabelText('Name')).toHaveValue('Pat Doe')
    await user.click(within(contactDialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Main contact' })).toHaveValue('Pat Doe'))

    await user.type(screen.getByLabelText('Name'), 'Newco rollout')
    await user.type(screen.getByLabelText('Value (US$)'), '8000')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(api.sent('POST', '/deals')).toHaveLength(1))
    expect(api.sent('POST', '/contacts')[0].body).toMatchObject({ name: 'Pat Doe', organization_id: 3 })
    expect(api.sent('POST', '/deals')[0].body).toMatchObject({ organization_id: 3, contact_id: 4, value: 8000 })
  })
})
