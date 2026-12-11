import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { activity, contact, deal, fakeApi, organization, refusal, renderApp } from '../../test-utils'

const STAGE_ENTRY = activity({
  id: 5,
  contact_id: null,
  deal_id: 1,
  deal_name: 'Website rebuild',
  type: 'stage',
  description: 'Moved from Qualified to Proposal',
})

const detail = (about: object = {}) => ({ ...deal(), activities: [STAGE_ENTRY], delete_refusal: null, ...about })

const section = (name: string) => screen.getByRole('region', { name })

describe('a deal’s page (R16)', () => {
  test('shows its figures, organization, contact and timeline', async () => {
    fakeApi({ 'GET /deals/1': detail() })
    renderApp('/deals/1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Website rebuild' })).toBeInTheDocument()
    const details = section('Details')
    expect(within(details).getByText('$20,000')).toBeInTheDocument()
    expect(within(details).getByText('50%')).toBeInTheDocument()
    expect(within(details).getByText('$10,000')).toBeInTheDocument()
    expect(within(details).getByText('Expected close')).toBeInTheDocument()
    expect(within(details).getByText('Jan 15, 2027')).toBeInTheDocument()
    expect(within(details).getAllByRole('link', { name: 'Northwind Logistics' })[0]).toHaveAttribute(
      'href',
      '/organizations/1',
    )
    expect(within(details).getByRole('link', { name: 'Jane Okafor' })).toHaveAttribute('href', '/contacts/1')
    expect(within(section('Timeline')).getByText('Moved from Qualified to Proposal')).toBeInTheDocument()
  })

  test('shows the sample data as nobody’s, until someone changes it (R45)', async () => {
    fakeApi({ 'GET /deals/1': detail({ changed_by: 'jane.okafor@acme.example' }) })
    renderApp('/deals/1')

    const details = await screen.findByRole('region', { name: 'Details' })
    const rows = within(details)
      .getAllByRole('term')
      .map((term) => term.parentElement!.textContent)
    expect(rows.slice(-2)).toEqual(['Added bySample data', 'Last changed byJane Okafor'])
    expect(within(section('Timeline')).getByRole('listitem')).toHaveTextContent('Sample data')
  })

  test('a late deal says so', async () => {
    fakeApi({ 'GET /deals/1': detail({ is_late: true, close_date: '2026-11-01' }) })
    renderApp('/deals/1')

    await screen.findByRole('heading', { level: 1, name: 'Website rebuild' })
    expect(screen.getByText('Late')).toBeInTheDocument()
  })

  test('a won deal is closed, and names the contact’s new organization if they moved (R14)', async () => {
    fakeApi({
      'GET /deals/1': detail({
        stage: 'won',
        probability: 100,
        close_date: '2026-11-02',
        contact_organization_id: 2,
        contact_organization_name: 'Contoso',
      }),
    })
    renderApp('/deals/1')

    const details = await screen.findByRole('region', { name: 'Details' })
    expect(within(details).getByText('Closed')).toBeInTheDocument()
    expect(within(details).getByRole('link', { name: 'Jane Okafor (now at Contoso)' })).toBeInTheDocument()
  })

  test('logs an activity against the deal', async () => {
    const api = fakeApi({ 'GET /deals/1': detail(), 'POST /activities': activity() })
    const user = renderApp('/deals/1')

    await user.type(await screen.findByLabelText('What happened?'), 'Sent the proposal')
    await user.click(screen.getByRole('button', { name: 'Log call' }))

    await waitFor(() => expect(api.sent('POST', '/activities')).toHaveLength(1))
    expect(api.sent('POST', '/activities')[0].body).toMatchObject({ description: 'Sent the proposal', deal_id: 1 })
  })

  test('edits the deal in a dialog, and deleting returns to the list', async () => {
    fakeApi({
      'GET /deals/1': detail({ activities: [] }),
      'GET /organizations': [organization()],
      'GET /contacts': [contact()],
      'GET /deals': [],
      'DELETE /deals/1': undefined,
    })
    const user = renderApp('/deals/1')

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(await screen.findByRole('dialog', { name: 'Edit deal' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Deals' })).toBeInTheDocument()
  })

  test('a deal with entries can’t be deleted, and they are listed (R18)', async () => {
    fakeApi({
      'GET /deals/1': detail({
        delete_refusal: "Website rebuild can't be deleted yet. It has 1 activity.",
      }),
    })
    const user = renderApp('/deals/1')

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', { name: "Can't delete yet" })
    expect(within(dialog).getByText(/Moved from Qualified to Proposal/)).toBeInTheDocument()
  })

  test('says so when the deal does not exist, or cannot be loaded', async () => {
    fakeApi({})
    renderApp('/deals/99')
    expect(await screen.findByRole('heading', { name: "This deal doesn't exist" })).toBeInTheDocument()
  })

  test('says so when the deal cannot be loaded', async () => {
    fakeApi({ 'GET /deals/1': refusal(500, 'Broken.') })
    renderApp('/deals/1')
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load this deal")
  })
})
