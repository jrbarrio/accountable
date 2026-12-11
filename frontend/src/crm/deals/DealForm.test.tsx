import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { addDays, today } from '../../shared/format'
import type { Contact, Deal } from '../types'
import { contactOptions, fieldsForStage, newDealStage, type SavedStage } from './dealFields'
import { DealForm } from './DealForm'

const person = (id: number, name: string, organization_id: number): Contact => ({
  id,
  name,
  organization_id,
  organization_name: '',
  status: 'lead',
  email: '',
  phone: '',
  job_title: '',
  added_by: null,
  changed_by: null,
})

// Jane has moved from Northwind (1) to Contoso (2).
const CONTACTS = [person(1, 'Sam Lee', 1), person(2, 'Jane Okafor', 2), person(3, 'Ann Cole', 2)]
const ORGANIZATIONS = [
  { id: 1, name: 'Northwind' },
  { id: 2, name: 'Contoso' },
]

const WON_DEAL: Deal = {
  id: 9,
  name: 'Website rebuild',
  organization_id: 1,
  organization_name: 'Northwind',
  contact_id: 2,
  contact_name: 'Jane Okafor',
  contact_organization_id: 2,
  contact_organization_name: 'Contoso',
  stage: 'won',
  value: 20000,
  probability: 100,
  expected_revenue: 20000,
  close_date: '2026-11-02',
  previous_close_date: '2027-02-01',
  is_late: false,
  position: 0,
  added_by: null,
  changed_by: null,
}

beforeEach(() => {
  vi.stubGlobal('fetch', async (url: string) => Response.json(url.endsWith('/contacts') ? CONTACTS : ORGANIZATIONS))
})
afterEach(() => vi.unstubAllGlobals())

const show = (deal?: Deal) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DealForm deal={deal} onClose={vi.fn()} />
    </QueryClientProvider>,
  )

const field = (label: string) => screen.getByLabelText(label)

async function chooseStage(name: string) {
  await userEvent.click(screen.getByRole('combobox', { name: 'Stage' }))
  await userEvent.click(await screen.findByRole('option', { name }))
}

describe('the deal form', () => {
  test('starts a new deal at New, closing in 30 days (R13)', () => {
    show()
    expect(screen.getByRole('combobox', { name: 'Stage' })).toHaveTextContent('New')
    expect(field('Probability (%)')).toHaveValue(10)
    expect(field('Expected close')).toHaveValue(addDays(today(), 30))
    expect(screen.getByRole('combobox', { name: 'Main contact' })).toBeDisabled()
  })

  test('requires every field (R13)', async () => {
    show()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    for (const message of [
      'Enter a name.',
      'Choose an organization.',
      'Choose a contact.',
      'Enter a value in whole dollars.',
    ]) {
      expect(await screen.findByText(message)).toBeInTheDocument()
    }
  })

  test('changes probability and date with the stage, before saving (R20, R21)', async () => {
    show()
    await chooseStage('Won')
    expect(field('Probability (%)')).toHaveValue(100)
    expect(field('Closed')).toHaveValue(today())

    await chooseStage('Proposal')
    expect(field('Probability (%)')).toHaveValue(50)
    expect(field('Expected close')).toHaveValue(addDays(today(), 30))
  })

  test('reopening shows the earlier expected date (R21)', async () => {
    show(WON_DEAL)
    expect(field('Closed')).toHaveValue('2026-11-02')
    await chooseStage('Negotiation')
    expect(field('Expected close')).toHaveValue('2027-02-01')
    await chooseStage('Won')
    expect(field('Closed')).toHaveValue('2026-11-02')
  })

  test('saves a close date again that a teammate further east set, still tomorrow here (R48)', async () => {
    const tomorrow = addDays(today(), 1)
    const sent = vi.fn()
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') sent(JSON.parse(String(init.body)))
      return Response.json(url.endsWith('/contacts') ? CONTACTS : ORGANIZATIONS)
    })
    show({ ...WON_DEAL, close_date: tomorrow })

    await userEvent.clear(field('Name'))
    await userEvent.type(field('Name'), 'Website relaunch')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    await vi.waitFor(() => expect(sent).toHaveBeenCalledOnce())
    expect(sent.mock.calls[0][0]).toMatchObject({ name: 'Website relaunch', close_date: tomorrow })
  })

  test('refuses a new close date that is in the future, and one saved on a deal still open (R21)', async () => {
    const tomorrow = addDays(today(), 1)
    show({ ...WON_DEAL, close_date: today() })
    await userEvent.clear(field('Closed'))
    await userEvent.type(field('Closed'), tomorrow)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText("This date can't be in the future.")).toBeInTheDocument()

    cleanup()
    show({ ...WON_DEAL, stage: 'negotiation', probability: 75, close_date: tomorrow })
    await chooseStage('Won')
    await userEvent.clear(field('Closed'))
    await userEvent.type(field('Closed'), tomorrow)
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText("This date can't be in the future.")).toBeInTheDocument()
  })

  test("lists the organization's people, and a closed deal's contact who moved (R14)", async () => {
    show(WON_DEAL)
    const contact = screen.getByRole('combobox', { name: 'Main contact' })
    await vi.waitFor(() => expect(contact).toHaveValue('Jane Okafor (now at Contoso)'))

    await userEvent.click(screen.getAllByRole('button', { name: 'Show the list' })[1])
    const options = within(await screen.findByRole('listbox')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Sam Lee', 'Jane Okafor (now at Contoso)', 'Add contact'])
  })
})

describe('what the stage decides', () => {
  const now = '2026-12-08'
  const open: SavedStage = {
    stage: 'proposal',
    probability: 40, // set by hand
    close_date: '2027-01-20',
    previous_close_date: null,
  }

  test('a probability set by hand returns with its stage (R20)', () => {
    const moved = fieldsForStage('negotiation', open, open, now)
    expect(moved.probability).toBe(75)
    const back = fieldsForStage('proposal', { stage: 'negotiation', ...moved }, open, now)
    expect(back.probability).toBe(40)
  })

  test('a date typed before changing between open stages is kept', () => {
    const typed = { stage: 'proposal' as const, close_date: '2027-03-03' }
    expect(fieldsForStage('negotiation', typed, open, now).close_date).toBe('2027-03-03')
  })

  test('closing sets today, whichever way it closes (R21)', () => {
    expect(fieldsForStage('lost', open, open, now)).toEqual({ probability: 0, close_date: now })
  })

  test('a deal added to Won is closed today, and offers 30 days if reopened', () => {
    const added = newDealStage('won', now)
    expect(added).toMatchObject({ probability: 100, close_date: now })
    expect(fieldsForStage('new', added, added, now).close_date).toBe('2027-01-07')
  })

  test('an open deal never offers a contact from elsewhere (R14)', () => {
    const openDeal: Deal = { ...WON_DEAL, stage: 'new' }
    expect(contactOptions(CONTACTS, 1, openDeal).map((o) => o.label)).toEqual(['Sam Lee'])
    expect(contactOptions(CONTACTS, 2, WON_DEAL).map((o) => o.label)).toEqual(['Jane Okafor', 'Ann Cole'])
  })
})
