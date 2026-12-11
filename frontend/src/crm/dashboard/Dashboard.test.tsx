import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { activity, dashboard, fakeApi, refusal, renderApp, wholeText } from '../../test-utils'

const MONTHS = dashboard().months

const followUp = (id: number, status: 'overdue' | 'today' | 'upcoming', description: string) =>
  activity({ id, description, follow_up_date: '2026-12-09', follow_up_status: status })

const section = (name: string) => screen.getByRole('region', { name })

describe('the dashboard (R33–R38)', () => {
  test('opens with what needs chasing, in three columns (R37)', async () => {
    fakeApi({
      'GET /dashboard': dashboard({
        follow_ups: [
          followUp(1, 'overdue', 'Send the quote'),
          followUp(2, 'today', 'Confirm the date'),
          followUp(3, 'upcoming', 'Walk through the plan'),
        ],
      }),
    })
    renderApp('/')

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
      '1 follow-up is overdue and 1 is due today.',
    )
    expect(within(section('Overdue')).getByText('Send the quote')).toBeInTheDocument()
    expect(within(section('Today')).getByText('Confirm the date')).toBeInTheDocument()
    expect(within(section('Upcoming')).getByRole('link', { name: 'Jane Okafor' })).toHaveAttribute(
      'href',
      '/contacts/1#log',
    )
  })

  test('shows the four figures, and what each is made of (R33)', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    renderApp('/')

    await screen.findByText('Open pipeline')
    const figures = screen.getAllByRole('term').map((term) => [term.textContent, term.nextElementSibling?.textContent])
    expect(figures).toEqual([
      ['Open pipeline', '$100,000'],
      ['Expected revenue', '$45,000'],
      ['Won this month', '$20,000'],
      ['Won, 12 months', '$90,000'],
    ])
    expect(screen.getByText('4 deals')).toBeInTheDocument()
    expect(screen.getByText('2 deals')).toBeInTheDocument()
    expect(screen.getByText('From open deals')).toBeInTheDocument()
  })

  test('shows the open pipeline as one bar, each stage with its figures (R35)', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    renderApp('/')

    const pipeline = await screen.findByRole('region', { name: 'Open pipeline by stage' })
    expect(within(pipeline).getByText('Proposal, 2 deals')).toBeInTheDocument()
    expect(within(pipeline).getByText('$60,000')).toBeInTheDocument()
    expect(within(pipeline).getByText(wholeText('$30,000 expected'))).toBeInTheDocument()
    expect(within(pipeline).getByText('New, 1 deal')).toBeInTheDocument()
    expect(within(pipeline).queryByText(/Qualified/)).not.toBeInTheDocument()
  })

  test('with nothing open, says so', async () => {
    fakeApi({
      'GET /dashboard': dashboard({
        stages: dashboard().stages.map((stage) => ({ ...stage, count: 0, value: 0, expected: 0 })),
      }),
    })
    renderApp('/')

    expect(await screen.findByText('No open deals.')).toBeInTheDocument()
  })

  test('lists the latest activity, each linked to its deal or contact (R37)', async () => {
    fakeApi({
      'GET /dashboard': dashboard({
        recent: [
          activity({ id: 1, description: 'Called about renewal' }),
          activity({ id: 2, contact_id: null, deal_id: 7, deal_name: 'Portal', type: 'stage', description: 'Moved' }),
        ],
      }),
    })
    renderApp('/')

    const recent = await screen.findByRole('region', { name: 'Recent activity' })
    expect(within(recent).getByText('Called about renewal')).toBeInTheDocument()
    expect(within(recent).getByRole('link', { name: 'Jane Okafor' })).toHaveAttribute('href', '/contacts/1')
    expect(within(recent).getByRole('link', { name: 'Portal' })).toHaveAttribute('href', '/deals/7')
    expect(within(recent).getByText('Stage')).toBeInTheDocument()
  })

  test('recent activity says who added each entry (R45)', async () => {
    fakeApi({
      'GET /dashboard': dashboard({
        recent: [activity({ id: 1, added_by: 'jane.okafor@acme.example' }), activity({ id: 2 })],
      }),
    })
    renderApp('/')

    const recent = await screen.findByRole('region', { name: 'Recent activity' })
    const [first, second] = within(recent).getAllByRole('listitem')
    expect(first).toHaveTextContent('Jane Okafor · Jane Okafor')
    expect(second).toHaveTextContent('Jane Okafor · Sample data')
  })

  test('with nothing logged, says so', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    renderApp('/')

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
  })

  test('the funnel and the monthly charts come with their figures in words (R34, R36)', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    renderApp('/')

    const revenue = await screen.findByRole('region', { name: 'Revenue won by month' })
    const rows = within(revenue).getAllByRole('row')
    expect(rows).toHaveLength(13)
    expect(rows[12]).toHaveTextContent('December 2026, to date')
    expect(rows[12]).toHaveTextContent('$20,000')

    const won = within(section('Deals won by month')).getAllByRole('row')
    expect(won[12]).toHaveTextContent('2')
    expect(section('Sales funnel')).toBeInTheDocument()
  })

  test('a month that is falling off its peak, and a year with no sales, both draw', async () => {
    fakeApi({
      'GET /dashboard': dashboard({
        months: MONTHS.map((month, index) => (index === 11 ? { ...month, value: 500 } : month)),
      }),
    })
    renderApp('/')
    const revenue = await screen.findByRole('region', { name: 'Revenue won by month' })
    expect(within(revenue).getAllByRole('row')[12]).toHaveTextContent('$500')
  })

  test('with no sales at all, the charts still draw', async () => {
    fakeApi({
      'GET /dashboard': dashboard({
        months: MONTHS.map((month) => ({ ...month, value: 0, count: 0 })),
        won_this_month: 0,
        won_last_12_months: 0,
      }),
    })
    renderApp('/')

    const revenue = await screen.findByRole('region', { name: 'Revenue won by month' })
    expect(within(revenue).getAllByRole('row')[12]).toHaveTextContent('$0')
  })

  test('says so when it cannot be loaded', async () => {
    fakeApi({ 'GET /dashboard': refusal(500, 'Broken.') })
    renderApp('/')

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the dashboard")
  })

  test('ticking a follow-up done saves it', async () => {
    const api = fakeApi({
      'GET /dashboard': dashboard({ follow_ups: [followUp(1, 'overdue', 'Send the quote')] }),
      'PUT /activities/1/done': activity({ done: true }),
    })
    const user = renderApp('/')

    await user.click(await screen.findByRole('checkbox', { name: 'Done: Send the quote' }))
    await waitFor(() => expect(api.sent('PUT', '/activities/1/done')).toHaveLength(1))
  })
})
