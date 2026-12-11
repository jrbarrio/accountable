import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'

import { contact, deal, fakeApi, organization, refusal, renderApp, wholeText } from '../../test-utils'

// Dragging needs a real browser's layout, and is tried there (e2e/pipeline.spec.ts). Here the
// library is a stand-in that hands over what the board does when a card is dropped.
const dnd = vi.hoisted(() => ({
  drop: undefined as undefined | ((result: unknown) => void),
  overColumns: false,
  lifted: false,
}))

vi.mock('@hello-pangea/dnd', () => ({
  DragDropContext: ({ children, onDragEnd }: { children: ReactNode; onDragEnd: (result: unknown) => void }) => {
    dnd.drop = onDragEnd
    return children
  },
  Droppable: ({ children }: { children: (provided: object, snapshot: object) => ReactNode }) =>
    children({ innerRef: () => {}, droppableProps: {}, placeholder: null }, { isDraggingOver: dnd.overColumns }),
  Draggable: ({ children }: { children: (provided: object, snapshot: object) => ReactNode }) =>
    children({ innerRef: () => {}, draggableProps: {}, dragHandleProps: {} }, { isDragging: dnd.lifted }),
}))

beforeEach(() => {
  dnd.overColumns = false
  dnd.lifted = false
})

const NEW = deal({ id: 1, name: 'Booking portal', stage: 'new', value: 10000, probability: 10, expected_revenue: 1000 })
const PROPOSAL = deal({ id: 2, name: 'Route study', value: 20000, expected_revenue: 10000 })
const LATE = deal({
  id: 3,
  name: 'Fleet audit',
  value: 30000,
  probability: 50,
  expected_revenue: 15000,
  close_date: '2026-11-20',
  is_late: true,
})
const WON = deal({ id: 4, name: 'Old project', stage: 'won', value: 5000, probability: 100, expected_revenue: 5000 })

const column = (name: string) => screen.getByRole('region', { name })

const drop = (draggableId: string, from: [string, number], to: [string, number] | null) =>
  act(async () =>
    dnd.drop?.({
      draggableId,
      source: { droppableId: from[0], index: from[1] },
      destination: to && { droppableId: to[0], index: to[1] },
    }),
  )

describe('the board (R25, R28)', () => {
  test('has a column for each stage, with its deals and totals', async () => {
    fakeApi({ 'GET /deals': [NEW, PROPOSAL, LATE, WON] })
    renderApp('/pipeline')

    await screen.findByText('Booking portal')
    expect(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'].map((name) => column(name))).toHaveLength(6)
    expect(within(column('Proposal')).getByText('$50,000')).toBeInTheDocument()
    expect(within(column('Proposal')).getByText(wholeText('$25,000 expected'))).toBeInTheDocument()
    expect(within(column('Proposal')).getByText('2')).toBeInTheDocument()
    // The total and the expected amount
    expect(within(column('Qualified')).getAllByText('$0')).toHaveLength(2)
    expect(within(column('New')).getByText('1')).toBeInTheDocument()
  })

  test('shows what is open in all, and where it sits', async () => {
    fakeApi({ 'GET /deals': [NEW, PROPOSAL, LATE, WON] })
    renderApp('/pipeline')

    await screen.findByText('Booking portal')
    const totals = screen.getByText('Open deals').closest('div')!
    expect(totals).toHaveTextContent('$60,000')
    expect(screen.getByText('Expected revenue').closest('div')).toHaveTextContent('$26,000')
    const bar = screen.getByRole('list', { name: 'Open value by stage' })
    expect(within(bar).getByText(wholeText('New 17%'))).toBeInTheDocument()
    expect(within(bar).getByText(wholeText('Proposal 83%'))).toBeInTheDocument()
  })

  test('with nothing open there is no share bar', async () => {
    fakeApi({ 'GET /deals': [WON] })
    renderApp('/pipeline')

    await screen.findByText('Old project')
    expect(screen.queryByText('Where the open value sits')).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Open value by stage' })).not.toBeInTheDocument()
  })

  test('a card shows the deal, links to it, and says when it is late (R24)', async () => {
    fakeApi({ 'GET /deals': [LATE, WON] })
    renderApp('/pipeline')

    const card = (await screen.findByText('Fleet audit')).closest('article')!
    expect(within(card).getByRole('link', { name: 'Fleet audit' })).toHaveAttribute('href', '/deals/3')
    expect(within(card).getByText('$30,000')).toBeInTheDocument()
    expect(within(card).getByText('Northwind Logistics')).toBeInTheDocument()
    expect(within(card).getByText('50%')).toBeInTheDocument()
    expect(within(card).getByText(wholeText('Closes Nov 20'))).toBeInTheDocument()
    expect(within(card).getByText('Late')).toBeInTheDocument()
    const won = screen.getByText('Old project').closest('article')!
    expect(within(won).getByText(/Closed/)).toBeInTheDocument()
    expect(within(won).queryByText('Late')).not.toBeInTheDocument()
  })

  test('clicking anywhere on a card follows its link to the deal', async () => {
    fakeApi({ 'GET /deals': [LATE], 'GET /deals/3': { ...LATE, activities: [], delete_refusal: null } })
    renderApp('/pipeline')

    const link = await screen.findByRole('link', { name: 'Fleet audit' })
    fireEvent.mouseDown(link, { clientX: 40, clientY: 40 })
    fireEvent.click(link, { clientX: 42, clientY: 41 })

    expect(await screen.findByRole('heading', { level: 1, name: 'Fleet audit' })).toBeInTheDocument()
  })

  test('a press that moved was a drag, so releasing it does not open the deal', async () => {
    fakeApi({ 'GET /deals': [LATE] })
    renderApp('/pipeline')

    const link = await screen.findByRole('link', { name: 'Fleet audit' })
    fireEvent.mouseDown(link, { clientX: 40, clientY: 40 })
    fireEvent.click(link, { clientX: 140, clientY: 40 })

    expect(screen.getByRole('heading', { level: 1, name: 'Pipeline' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Fleet audit' })).toBeInTheDocument()
  })

  test('shows a column a card is over, and a card that is lifted', async () => {
    dnd.overColumns = true
    dnd.lifted = true
    fakeApi({ 'GET /deals': [NEW] })
    renderApp('/pipeline')

    expect(await screen.findByText('Booking portal')).toBeInTheDocument()
  })

  test('says so when the deals cannot be loaded', async () => {
    fakeApi({ 'GET /deals': refusal(500, 'Broken.') })
    renderApp('/pipeline')

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load deals")
  })

  test('a deal can be added straight into a column, at that stage (R27)', async () => {
    fakeApi({ 'GET /deals': [NEW], 'GET /organizations': [organization()], 'GET /contacts': [contact()] })
    const user = renderApp('/pipeline')

    await user.click(await screen.findByRole('button', { name: 'Add deal to Proposal' }))
    expect(await screen.findByRole('combobox', { name: 'Stage' })).toHaveTextContent('Proposal')
    expect(screen.getByLabelText('Probability (%)')).toHaveValue(50)
  })
})

describe('dropping a card (R26)', () => {
  const board = () => {
    let rows = [NEW, PROPOSAL]
    const api = fakeApi({
      'GET /deals': () => rows,
      'POST /deals/1/move': () => {
        rows = [deal({ ...NEW, stage: 'qualified', probability: 25, expected_revenue: 2500 }), PROPOSAL]
        return rows[0]
      },
    })
    return api
  }

  test('moves it to the other column and saves the exact place', async () => {
    const api = board()
    renderApp('/pipeline')
    await screen.findByText('Booking portal')

    await drop('1', ['new', 0], ['qualified', 0])

    await waitFor(() => expect(within(column('Qualified')).getByText('Booking portal')).toBeInTheDocument())
    expect(within(column('New')).queryByText('Booking portal')).not.toBeInTheDocument()
    expect(within(column('Qualified')).getByText('25%')).toBeInTheDocument()
    expect(api.sent('POST', '/deals/1/move')[0].body).toEqual({ stage: 'qualified', position: 0 })
  })

  test('a card dropped nowhere, or back where it was, saves nothing', async () => {
    const api = board()
    renderApp('/pipeline')
    await screen.findByText('Booking portal')

    await drop('1', ['new', 0], null)
    await drop('1', ['new', 0], ['new', 0])

    expect(api.calls.filter((call) => call.method === 'POST')).toHaveLength(0)
  })

  test('a move that could not be saved says so, and the card goes back', async () => {
    fakeApi({
      'GET /deals': [NEW, PROPOSAL],
      'POST /deals/1/move': refusal(409, 'Jane Okafor no longer works at Northwind Logistics.'),
    })
    renderApp('/pipeline')
    await screen.findByText('Booking portal')

    await drop('1', ['new', 0], ['proposal', 0])

    expect(await screen.findByText('Jane Okafor no longer works at Northwind Logistics.')).toBeInTheDocument()
    await waitFor(() => expect(within(column('New')).getByText('Booking portal')).toBeInTheDocument())
  })

  test('a card the board does not have is not moved on screen', async () => {
    const api = board()
    renderApp('/pipeline')
    await screen.findByText('Booking portal')

    await drop('99', ['new', 0], ['qualified', 0])

    await waitFor(() => expect(api.sent('POST', '/deals/99/move')).toHaveLength(1))
    expect(within(column('New')).getByText('Booking portal')).toBeInTheDocument()
  })
})
