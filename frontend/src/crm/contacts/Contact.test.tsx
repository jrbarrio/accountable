import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { addDays, today } from '../../shared/format'
import { activity, contact, deal, fakeApi, refusal, renderApp, wholeText } from '../../test-utils'

const CALL = activity({ id: 1, description: 'Talked through the quote' })
const FOLLOW_UP = activity({
  id: 2,
  type: 'email',
  description: 'Sent the contract',
  follow_up_date: '2026-12-01',
  follow_up_status: 'overdue',
})
const ON_A_DEAL = activity({
  id: 3,
  contact_id: null,
  deal_id: 4,
  deal_name: 'Website rebuild',
  type: 'stage',
  description: 'Moved from New to Qualified',
})

const detail = (about: object = {}) => ({
  ...contact(),
  deals: [deal({ id: 4 })],
  activities: [CALL, FOLLOW_UP, ON_A_DEAL],
  delete_refusal: null,
  ...about,
})

const section = (name: string) => screen.getByRole('region', { name })

describe('a contact’s page (R16)', () => {
  test('shows the person, their organization, deals and timeline', async () => {
    fakeApi({ 'GET /contacts/1': detail() })
    renderApp('/contacts/1')

    expect(await screen.findByRole('heading', { level: 1, name: 'Jane Okafor' })).toBeInTheDocument()
    expect(screen.getByText(/Operations director at/)).toBeInTheDocument()
    expect(within(section('Details')).getByRole('link', { name: 'jane@northwind.example' })).toHaveAttribute(
      'href',
      'mailto:jane@northwind.example',
    )
    expect(within(section('Deals')).getByText('Northwind Logistics')).toBeInTheDocument()
    expect(within(section('Timeline')).getByText('Talked through the quote')).toBeInTheDocument()
  })

  test('says who added the contact, changed them and added each entry (R45)', async () => {
    fakeApi({
      'GET /contacts/1': detail({
        added_by: 'sam.lee@acme.example',
        changed_by: 'ann.cole@acme.example',
        activities: [activity({ added_by: 'mary-jane.smith@acme.example' }), FOLLOW_UP],
      }),
    })
    renderApp('/contacts/1')

    const details = await screen.findByRole('region', { name: 'Details' })
    const rows = within(details)
      .getAllByRole('term')
      .map((term) => term.parentElement!.textContent)
    expect(rows.slice(-2)).toEqual(['Added bySam Lee', 'Last changed byAnn Cole'])
    const [first, second] = within(section('Timeline')).getAllByRole('listitem')
    expect(first).toHaveTextContent('Mary-Jane Smith')
    expect(second).toHaveTextContent('Sample data')
  })

  test('with no job title, the subtitle is just the organization', async () => {
    fakeApi({ 'GET /contacts/1': detail({ job_title: '' }) })
    renderApp('/contacts/1')

    await screen.findByRole('heading', { level: 1, name: 'Jane Okafor' })
    expect(screen.queryByText(/ at /)).not.toBeInTheDocument()
  })

  test('the timeline names the deal behind an entry, and stage entries can only be deleted (R30, R31)', async () => {
    fakeApi({ 'GET /contacts/1': detail() })
    renderApp('/contacts/1')

    const timeline = await screen.findByRole('region', { name: 'Timeline' })
    expect(within(timeline).getByRole('link', { name: 'Website rebuild' })).toHaveAttribute('href', '/deals/4')
    expect(within(timeline).queryByRole('button', { name: 'Edit activity: Moved from New to Qualified' })).toBeNull()
    expect(within(timeline).getByRole('button', { name: 'Delete activity: Moved from New to Qualified' })).toBeVisible()
    expect(within(timeline).getByRole('button', { name: 'Edit activity: Talked through the quote' })).toBeVisible()
  })

  test('says so when nothing has been logged', async () => {
    fakeApi({ 'GET /contacts/1': detail({ activities: [], deals: [] }) })
    renderApp('/contacts/1')

    expect(await screen.findByText('Nothing logged yet.')).toBeInTheDocument()
    expect(screen.getByText('No deals yet.')).toBeInTheDocument()
  })

  test('opened from a follow-up, it has the activity box ready to type in', async () => {
    fakeApi({ 'GET /contacts/1': detail() })
    renderApp('/contacts/1#log')

    const box = await screen.findByLabelText('What happened?')
    await waitFor(() => expect(box).toHaveFocus())
  })

  test('edits and deletes the contact from its page', async () => {
    const api = fakeApi({
      'GET /contacts/1': detail({ activities: [], deals: [] }),
      'GET /organizations': [],
      'PUT /contacts/1': contact(),
      'DELETE /contacts/1': undefined,
      'GET /contacts': [],
    })
    const user = renderApp('/contacts/1')

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    expect(await screen.findByRole('dialog', { name: 'Edit contact' })).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Job title'))
    await user.type(screen.getByLabelText('Job title'), 'Head of operations')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.sent('PUT', '/contacts/1')[0].body).toMatchObject({ job_title: 'Head of operations' })

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Contacts' })).toBeInTheDocument()
  })

  test('says so when the contact does not exist, or cannot be loaded', async () => {
    fakeApi({})
    renderApp('/contacts/99')
    expect(await screen.findByRole('heading', { name: "This contact doesn't exist" })).toBeInTheDocument()
  })

  test('says so when the contact cannot be loaded', async () => {
    fakeApi({ 'GET /contacts/1': refusal(500, 'Broken.') })
    renderApp('/contacts/1')
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load this contact")
  })
})

describe('logging an activity (R29)', () => {
  const logging = () =>
    fakeApi({
      'GET /contacts/1': detail({ activities: [] }),
      'POST /activities': activity({ id: 20 }),
    })

  test('a call is the default, and what happened is required', async () => {
    const api = logging()
    const user = renderApp('/contacts/1')
    await user.click(await screen.findByRole('button', { name: 'Log call' }))

    expect(await screen.findByText('Describe what happened.')).toBeInTheDocument()
    expect(api.sent('POST', '/activities')).toHaveLength(0)
  })

  test('saves the activity against the contact, clears the box and says it was saved', async () => {
    const api = logging()
    const user = renderApp('/contacts/1')

    await user.type(await screen.findByLabelText('What happened?'), 'Agreed the scope')
    await user.click(screen.getByRole('button', { name: 'Log call' }))

    await waitFor(() => expect(screen.getByLabelText('What happened?')).toHaveValue(''))
    const [sent] = api.sent('POST', '/activities')
    expect(sent.body).toMatchObject({
      type: 'call',
      description: 'Agreed the scope',
      follow_up_date: null,
      contact_id: 1,
    })
    expect(Date.parse((sent.body as { happened_at: string }).happened_at)).not.toBeNaN()
    expect(await screen.findByText('Saved to the timeline.')).toBeInTheDocument()
  })

  test('another type changes the button, and stays chosen for the next one', async () => {
    const api = logging()
    const user = renderApp('/contacts/1')

    await user.click(await screen.findByRole('radio', { name: 'Note' }))
    await user.type(screen.getByLabelText('What happened?'), 'Prefers email')
    await user.click(screen.getByRole('button', { name: 'Log note' }))

    await waitFor(() => expect(api.sent('POST', '/activities')).toHaveLength(1))
    expect(api.sent('POST', '/activities')[0].body).toMatchObject({ type: 'note' })
    await waitFor(() => expect(screen.getByLabelText('What happened?')).toHaveValue(''))
    expect(screen.getByRole('radio', { name: 'Note' })).toBeChecked()
  })

  test('a follow-up shortcut sets the date, and pressing it again clears it (R29)', async () => {
    const api = logging()
    const user = renderApp('/contacts/1')

    const tomorrow = await screen.findByRole('button', { name: 'Tomorrow' })
    await user.click(tomorrow)
    expect(tomorrow).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Follow up')).toHaveValue(addDays(today(), 1))

    await user.click(screen.getByRole('button', { name: 'Next week' }))
    expect(tomorrow).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByRole('button', { name: 'Next week' }))
    expect(screen.getByLabelText('Follow up')).toHaveValue('')

    await user.click(screen.getByRole('button', { name: 'In 3 days' }))
    await user.type(screen.getByLabelText('What happened?'), 'Call back')
    await user.click(screen.getByRole('button', { name: 'Log call' }))
    await waitFor(() => expect(api.sent('POST', '/activities')).toHaveLength(1))
    expect(api.sent('POST', '/activities')[0].body).toMatchObject({ follow_up_date: addDays(today(), 3) })
  })

  test('Ctrl+Enter saves, and pressed twice quickly saves once', async () => {
    const api = logging()
    const user = renderApp('/contacts/1')

    await user.type(await screen.findByLabelText('What happened?'), 'Quick note')
    await user.keyboard('{Control>}{Enter}{Enter}{/Control}')

    await waitFor(() => expect(api.sent('POST', '/activities')).toHaveLength(1))
    await waitFor(() => expect(screen.getByLabelText('What happened?')).toHaveValue(''))
    expect(api.sent('POST', '/activities')).toHaveLength(1)
  })

  test('refuses a time in the future, and a year with too few digits', async () => {
    logging()
    const user = renderApp('/contacts/1')
    const when = await screen.findByLabelText('When')

    await user.type(screen.getByLabelText('What happened?'), 'Planned call')
    await user.clear(when)
    await user.type(when, `${new Date().getFullYear() + 1}-01-01T10:00`)
    await user.click(screen.getByRole('button', { name: 'Log call' }))
    expect(await screen.findByText("This can't be in the future.")).toBeInTheDocument()

    await user.clear(when)
    await user.type(when, '0027-01-01T10:00')
    await user.click(screen.getByRole('button', { name: 'Log call' }))
    expect(await screen.findByText('Enter a four-digit year, 1900 or later.')).toBeInTheDocument()
  })

  test('shows why a save was refused', async () => {
    fakeApi({
      'GET /contacts/1': detail({ activities: [] }),
      'POST /activities': refusal(422, 'Check the values and try again.'),
    })
    const user = renderApp('/contacts/1')
    await user.type(await screen.findByLabelText('What happened?'), 'Anything')
    await user.click(screen.getByRole('button', { name: 'Log call' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Check the values and try again.')
  })
})

describe('what is already on the timeline', () => {
  test('a follow-up not done is flagged, and ticking it saves at once (R32)', async () => {
    const api = fakeApi({
      'GET /contacts/1': detail(),
      'PUT /activities/2/done': activity({ id: 2, done: true }),
    })
    const user = renderApp('/contacts/1')

    const timeline = await screen.findByRole('region', { name: 'Timeline' })
    expect(within(timeline).getByText('Overdue')).toBeInTheDocument()
    expect(within(timeline).getByText(wholeText('Follow up Dec 1, 2026'))).toBeInTheDocument()

    await user.click(within(timeline).getByRole('checkbox', { name: 'Done: Sent the contract' }))
    await waitFor(() => expect(api.sent('PUT', '/activities/2/done')).toHaveLength(1))
    expect(api.sent('PUT', '/activities/2/done')[0].body).toEqual({ done: true })
  })

  test('a follow-up due today says so, and a done one carries no flag', async () => {
    fakeApi({
      'GET /contacts/1': detail({
        activities: [
          activity({ id: 5, description: 'Due now', follow_up_date: '2026-12-09', follow_up_status: 'today' }),
          activity({
            id: 6,
            description: 'Finished',
            follow_up_date: '2026-12-01',
            follow_up_status: 'overdue',
            done: true,
          }),
        ],
      }),
    })
    renderApp('/contacts/1')

    const timeline = await screen.findByRole('region', { name: 'Timeline' })
    expect(within(timeline).getByText('Today')).toBeInTheDocument()
    expect(within(timeline).queryByText('Overdue')).not.toBeInTheDocument()
    expect(within(timeline).getByRole('checkbox', { name: 'Done: Finished' })).toBeChecked()
  })

  test('a follow-up that could not be saved says so, and the box goes back', async () => {
    fakeApi({
      'GET /contacts/1': detail(),
      'PUT /activities/2/done': refusal(500, 'Broken.'),
    })
    const user = renderApp('/contacts/1')

    const box = await screen.findByRole('checkbox', { name: 'Done: Sent the contract' })
    await user.click(box)
    expect(await screen.findByText('Broken.')).toBeInTheDocument()
    await waitFor(() => expect(box).not.toBeChecked())
  })

  test('edits an activity in a dialog, keeping its time (R31)', async () => {
    const api = fakeApi({
      'GET /contacts/1': detail(),
      'PUT /activities/1': CALL,
    })
    const user = renderApp('/contacts/1')

    await user.click(await screen.findByRole('button', { name: 'Edit activity: Talked through the quote' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit activity' })
    expect(within(dialog).getByLabelText('What happened?')).toHaveValue('Talked through the quote')
    await user.clear(within(dialog).getByLabelText('What happened?'))
    await user.type(within(dialog).getByLabelText('What happened?'), 'Agreed the quote')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.sent('PUT', '/activities/1')[0].body).toEqual({
      type: 'call',
      description: 'Agreed the quote',
      happened_at: '2026-12-01T10:00:00Z', // the saved time, as it was
      follow_up_date: null,
    })
  })

  test('cancelling an edit closes the dialog and saves nothing', async () => {
    const api = fakeApi({ 'GET /contacts/1': detail() })
    const user = renderApp('/contacts/1')

    await user.click(await screen.findByRole('button', { name: 'Edit activity: Talked through the quote' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(api.calls.filter((call) => call.method === 'PUT')).toHaveLength(0)
  })

  test('deletes an activity after asking (R17, R31)', async () => {
    const api = fakeApi({ 'GET /contacts/1': detail(), 'DELETE /activities/1': undefined })
    const user = renderApp('/contacts/1')

    await user.click(await screen.findByRole('button', { name: 'Delete activity: Talked through the quote' }))
    expect(await screen.findByRole('dialog', { name: 'Delete this activity?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.sent('DELETE', '/activities/1')).toHaveLength(1)
  })
})
