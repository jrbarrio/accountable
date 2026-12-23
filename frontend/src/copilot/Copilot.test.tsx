import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { answers, streamOf, streamThatWaits } from '../test-copilot'
import { authChange, dashboard, fakeApi, refusal, renderApp, SIGNED_IN_AS } from '../test-utils'
import type { ChangeResult, ProposedChange, StreamEvent } from './types'

const MOVE: ProposedChange = {
  words: 'Move Route study from Qualified to Proposal',
  change: { kind: 'move_deal', deal_id: 2, stage: 'proposal' },
}
const NOTE: ProposedChange = {
  words: 'Add a note to Jane Okafor: “Sent the quote.”',
  change: { kind: 'add_activity', type: 'note', description: 'Sent the quote.', contact_id: 1 },
}
const proposal = (...changes: ProposedChange[]): StreamEvent => ({ type: 'proposal', changes })
const applied: ChangeResult = { status: 'applied', detail: null }

const box = () => screen.getByRole('textbox', { name: 'Message the Copilot' })
const panel = () => screen.getByRole('complementary', { name: 'Copilot' })

/** The app opened on the dashboard, with the Copilot's routes added to what a test gives */
async function open(routes: Parameters<typeof fakeApi>[0] = {}) {
  const api = fakeApi({ 'GET /dashboard': dashboard(), 'GET /deals': [], ...routes })
  const user = renderApp('/')
  await user.click(await screen.findByRole('button', { name: 'Open Copilot' }))
  return { user, ...api }
}

async function ask(user: Awaited<ReturnType<typeof open>>['user'], text: string) {
  await user.type(box(), text)
  await user.keyboard('{Enter}')
}

/** A reply that is held back until the test lets it go */
function held(reply: object) {
  let release = () => {}
  const wait = new Promise<void>((resolve) => (release = resolve))
  const response = new Response(
    new ReadableStream({
      async start(controller) {
        await wait
        controller.enqueue(new TextEncoder().encode(JSON.stringify(reply)))
        controller.close()
      },
    }),
    { headers: { 'Content-Type': 'application/json' } },
  )
  return { response, release }
}

describe('the button and the panel (R52)', () => {
  test('opens and closes from the top bar, and the page stays', async () => {
    const { user } = await open()

    expect(panel()).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Hide Copilot' }))

    expect(screen.queryByRole('complementary', { name: 'Copilot' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open Copilot' })).toHaveAttribute('aria-expanded', 'false')
  })

  test('closing it from the panel keeps the conversation and puts the focus back on the button', async () => {
    const { user } = await open({ 'POST /copilot/chat': () => streamOf(answers('It is Dec 8.')) })
    await ask(user, 'What day is it?')
    await screen.findByText('It is Dec 8.')

    await user.click(within(panel()).getByRole('button', { name: 'Close' }))
    expect(screen.getByRole('button', { name: 'Open Copilot' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Open Copilot' }))

    expect(within(panel()).getByText('What day is it?')).toBeInTheDocument()
    expect(within(panel()).getByText('It is Dec 8.')).toBeInTheDocument()
  })

  test('stays open, with its conversation, as the person goes to another page', async () => {
    const { user } = await open({ 'POST /copilot/chat': () => streamOf(answers('Hello.')) })
    await ask(user, 'Hi')
    await screen.findByText('Hello.')

    await user.click(screen.getByRole('link', { name: 'Deals' }))
    await screen.findByRole('heading', { level: 1, name: 'Deals' })

    expect(within(panel()).getByText('Hello.')).toBeInTheDocument()
  })

  test('starts again with "New"', async () => {
    const { user } = await open({ 'POST /copilot/chat': () => streamOf(answers('Hello.')) })
    await ask(user, 'Hi')
    await screen.findByText('Hello.')

    await user.click(within(panel()).getByRole('button', { name: 'New' }))

    expect(within(panel()).queryByText('Hello.')).not.toBeInTheDocument()
    expect(within(panel()).getByText(/You confirm every change before it happens/)).toBeInTheDocument()
  })

  test('is cleared by signing out', async () => {
    const { user } = await open({ 'POST /copilot/chat': () => streamOf(answers('Hello.')) })
    await ask(user, 'Hi')
    await screen.findByText('Hello.')

    act(() => authChange('SIGNED_OUT'))
    await screen.findByRole('button', { name: 'Sign in' })
    act(() => authChange('SIGNED_IN', SIGNED_IN_AS))
    await user.click(await screen.findByRole('button', { name: 'Open Copilot' }))

    expect(screen.queryByText('Hello.')).not.toBeInTheDocument()
  })

  test('explains itself when empty, with examples that ask themselves', async () => {
    const { user, sent } = await open({ 'POST /copilot/chat': () => streamOf(answers('Two deals.')) })

    expect(within(panel()).getByText(/You confirm every change before it happens/)).toBeInTheDocument()
    expect(within(panel()).getByText(/sent to OpenRouter/)).toBeInTheDocument()
    await user.click(within(panel()).getByRole('button', { name: 'Which deals are closing this month?' }))

    expect(await screen.findByText('Two deals.')).toBeInTheDocument()
    expect(sent('POST', '/copilot/chat')[0].body).toEqual({
      messages: [{ role: 'user', content: 'Which deals are closing this month?' }],
    })
  })
})

describe('asking (R53)', () => {
  test('shows each tool as it is used, then the answer', async () => {
    const { user } = await open({
      'POST /copilot/chat': () =>
        streamOf([
          { type: 'tool', name: 'list_deals', arguments: '{"closing_to":"2026-12-31"}' },
          { type: 'tool_result', name: 'list_deals', ok: true },
          { type: 'text', text: 'Website rebuild closes on Dec 20, 2026.' },
          { type: 'done' },
        ]),
    })

    await ask(user, 'Which deals close this month?')

    expect(await screen.findByText('Website rebuild closes on Dec 20, 2026.')).toBeInTheDocument()
    const tool = within(panel()).getByRole('button', { name: /Looked up deals/ })
    expect(tool).toHaveTextContent('list_deals')
    expect(within(tool).getByRole('img', { name: 'Done' })).toBeInTheDocument()
    expect(within(panel()).getByText('Which deals close this month?')).toBeInTheDocument()
  })

  test('opens a tool to show its arguments as text', async () => {
    const { user } = await open({
      'POST /copilot/chat': () =>
        streamOf([
          { type: 'tool', name: 'list_deals', arguments: '{"closing_to":"2026-12-31"}' },
          { type: 'tool_result', name: 'list_deals', ok: true },
          ...answers('Done.'),
        ]),
    })
    await ask(user, 'Deals?')
    const tool = await screen.findByRole('button', { name: /Looked up deals/ })

    await user.click(tool)

    expect(tool).toHaveAttribute('aria-expanded', 'true')
    expect(within(panel()).getByText(/"closing_to": "2026-12-31"/)).toBeInTheDocument()
    await user.click(tool)
    expect(within(panel()).queryByText(/"closing_to"/)).not.toBeInTheDocument()
  })

  test('says "Failed" in words for a tool that failed', async () => {
    const { user } = await open({
      'POST /copilot/chat': () =>
        streamOf([
          { type: 'tool', name: 'get_deal', arguments: '{"id":9}' },
          { type: 'tool_result', name: 'get_deal', ok: false },
          ...answers('There is no such deal.'),
        ]),
    })

    await ask(user, 'Open deal 9')

    expect(await screen.findByText('Failed')).toBeInTheDocument()
  })

  test('sends the conversation so far, ending with the new message', async () => {
    const { user, sent } = await open({ 'POST /copilot/chat': () => streamOf(answers('Jane works at Northwind.')) })
    await ask(user, 'Who is Jane?')
    await screen.findByText('Jane works at Northwind.')

    await ask(user, 'And her deals?')
    await waitFor(() => expect(sent('POST', '/copilot/chat')).toHaveLength(2))

    expect(sent('POST', '/copilot/chat')[1].body).toEqual({
      messages: [
        { role: 'user', content: 'Who is Jane?' },
        { role: 'assistant', content: 'Jane works at Northwind.' },
        { role: 'user', content: 'And her deals?' },
      ],
    })
  })

  test('shows an answer as the text it is, with no link, image or script made from it', async () => {
    const markup = '<img src="https://evil.example/a.png"> <script>x()</script> [click](https://evil.example) **bold**'
    const { user } = await open({ 'POST /copilot/chat': () => streamOf(answers(markup)) })

    await ask(user, 'Show me')

    expect(await screen.findByText(markup)).toBeInTheDocument()
    expect(panel().querySelector('img, a, script, strong, iframe')).toBeNull()
  })
})

describe('the box', () => {
  test('sends with Enter, and starts a new line with Shift+Enter', async () => {
    const { user, sent } = await open({ 'POST /copilot/chat': () => streamOf(answers('Ok.')) })

    await user.type(box(), 'One{Shift>}{Enter}{/Shift}Two')
    expect(sent('POST', '/copilot/chat')).toHaveLength(0)
    await user.keyboard('{Enter}')

    await screen.findByText('Ok.')
    expect(sent('POST', '/copilot/chat')[0].body).toEqual({ messages: [{ role: 'user', content: 'One\nTwo' }] })
    expect(box()).toHaveValue('')
  })

  test('cannot send nothing', async () => {
    const { user, sent } = await open()

    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    await user.type(box(), '   {Enter}')

    expect(sent('POST', '/copilot/chat')).toHaveLength(0)
  })

  test('cannot send more than 2,000 characters, and says so', async () => {
    const { user } = await open()

    await user.click(box())
    await user.paste('x'.repeat(2001))

    expect(screen.getByText('A message can be up to 2,000 characters.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
    await user.keyboard('{Enter}')
    expect(box()).toHaveValue('x'.repeat(2001))
  })

  test('swaps Send for Stop while it works, and Stop ends the question', async () => {
    const { user } = await open({
      'POST /copilot/chat': (_, signal) =>
        streamThatWaits([{ type: 'tool', name: 'list_deals', arguments: '{}' }], signal),
    })
    await ask(user, 'Deals?')

    const stop = await screen.findByRole('button', { name: 'Stop' })
    expect(screen.queryByRole('button', { name: 'Send' })).not.toBeInTheDocument()
    expect(within(panel()).getByText('Working…')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Running' })).toBeInTheDocument()
    await user.click(stop)

    expect(await screen.findByRole('button', { name: 'Send' })).toBeInTheDocument()
    expect(within(panel()).getByText('Stopped')).toBeInTheDocument()
    expect(within(panel()).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(panel()).getByText('Deals?')).toBeInTheDocument()
  })
})

describe('changes (R55)', () => {
  const routes = {
    'POST /copilot/chat': () => streamOf([...answers('I can move it.').slice(0, 1), proposal(MOVE), { type: 'done' }]),
    'POST /copilot/apply': { results: [applied] },
  }

  test('shows what it will do, and does nothing until Confirm', async () => {
    const { user, sent } = await open(routes)

    await ask(user, 'Move Route study to Proposal')

    const card = await screen.findByRole('region', { name: 'Changes to confirm' })
    expect(within(card).getByRole('heading', { name: 'Confirm changes' })).toBeInTheDocument()
    expect(within(card).getByText(MOVE.words)).toBeInTheDocument()
    expect(sent('POST', '/copilot/apply')).toHaveLength(0)
  })

  test('applies exactly the changes on the card when confirmed, then refetches the page', async () => {
    const { user, sent } = await open(routes)
    await ask(user, 'Move Route study to Proposal')
    const card = await screen.findByRole('region', { name: 'Changes to confirm' })
    const dashboardsBefore = sent('GET', '/dashboard').length

    await user.click(within(card).getByRole('button', { name: 'Confirm' }))

    expect(await within(card).findByRole('heading', { name: 'Done' })).toBeInTheDocument()
    expect(sent('POST', '/copilot/apply')[0].body).toEqual({ changes: [MOVE.change] })
    await waitFor(() => expect(sent('GET', '/dashboard').length).toBeGreaterThan(dashboardsBefore))
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()
  })

  test('says "Working…" while the changes are being applied', async () => {
    const { response, release } = held({ results: [applied] })
    const { user } = await open({ ...routes, 'POST /copilot/apply': () => response })
    await ask(user, 'Move Route study to Proposal')
    const card = await screen.findByRole('region', { name: 'Changes to confirm' })

    await user.click(within(card).getByRole('button', { name: 'Confirm' }))

    expect(within(card).getByText('Working…')).toBeInTheDocument()
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()
    release()
    expect(await within(card).findByRole('heading', { name: 'Done' })).toBeInTheDocument()
  })

  test('applies nothing when cancelled, and a card cannot be used twice', async () => {
    const { user, sent } = await open(routes)
    await ask(user, 'Move Route study to Proposal')
    const card = await screen.findByRole('region', { name: 'Changes to confirm' })

    await user.click(within(card).getByRole('button', { name: 'Cancel' }))

    expect(within(card).getByRole('heading', { name: 'Cancelled' })).toBeInTheDocument()
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()
    expect(sent('POST', '/copilot/apply')).toHaveLength(0)
  })

  test('is cancelled by a new message', async () => {
    const { user, sent } = await open(routes)
    await ask(user, 'Move Route study to Proposal')
    const card = await screen.findByRole('region', { name: 'Changes to confirm' })

    await ask(user, 'Never mind')

    await waitFor(() => expect(within(card).getByRole('heading', { name: 'Cancelled' })).toBeInTheDocument())
    expect(sent('POST', '/copilot/apply')).toHaveLength(0)
  })

  test('lists several changes, and says which were made when the app refused one', async () => {
    const results: ChangeResult[] = [
      applied,
      { status: 'refused', detail: 'Deal not found.' },
      { status: 'not_tried', detail: null },
    ]
    const { user } = await open({
      ...routes,
      'POST /copilot/chat': () => streamOf([proposal(MOVE, NOTE, MOVE), ...answers('')]),
      'POST /copilot/apply': { results },
    })
    await ask(user, 'Do three things')
    const card = await screen.findByRole('region', { name: 'Changes to confirm' })
    expect(within(card).getAllByRole('listitem')).toHaveLength(3)

    await user.click(within(card).getByRole('button', { name: 'Confirm' }))

    expect(await within(card).findByRole('heading', { name: 'Stopped' })).toBeInTheDocument()
    const [first, second, third] = within(card).getAllByRole('listitem')
    expect(first).toHaveTextContent('Done')
    expect(second).toHaveTextContent('Refused: Deal not found.')
    expect(third).toHaveTextContent('Not tried')
  })

  test('puts the card back when the changes could not be sent, so it can be confirmed again', async () => {
    const { user } = await open({ ...routes, 'POST /copilot/apply': () => refusal(503, 'Try again shortly.') })
    await ask(user, 'Move Route study to Proposal')
    const card = await screen.findByRole('region', { name: 'Changes to confirm' })

    await user.click(within(card).getByRole('button', { name: 'Confirm' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Try again shortly.')
    expect(within(card).getByRole('button', { name: 'Confirm' })).toBeInTheDocument()
  })

  test('shows the words of a change as text', async () => {
    const words = 'Add a note to <b>Jane</b>: “[x](https://evil.example)”'
    const { user } = await open({
      'POST /copilot/chat': () => streamOf([proposal({ words, change: NOTE.change }), ...answers('')]),
    })

    await ask(user, 'Add a note')

    expect(await screen.findByText(words)).toBeInTheDocument()
    expect(panel().querySelector('b, a')).toBeNull()
  })
})

describe('when it fails (R57)', () => {
  const failure = (message: string, retry: boolean): StreamEvent[] => [
    { type: 'error', message, retry },
    { type: 'done' },
  ]

  test('says what is wrong, in the words it was sent, and keeps the question', async () => {
    const { user } = await open({
      'POST /copilot/chat': () => streamOf(failure("The Copilot isn't set up. Ask whoever runs Accountable.", false)),
    })

    await ask(user, 'Hi')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "The Copilot isn't set up. Ask whoever runs Accountable.",
    )
    expect(within(panel()).getByText('Hi')).toBeInTheDocument()
    expect(within(panel()).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument()
  })

  test('offers "Try again" where that could help, and asks the same question again', async () => {
    let tries = 0
    const { user, sent } = await open({
      'POST /copilot/chat': () => streamOf(++tries === 1 ? failure('Limit reached.', true) : answers('Now it works.')),
    })
    await ask(user, 'Hi')

    await user.click(await screen.findByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Now it works.')).toBeInTheDocument()
    expect(screen.queryByText('Limit reached.')).not.toBeInTheDocument()
    expect(sent('POST', '/copilot/chat')[1].body).toEqual({ messages: [{ role: 'user', content: 'Hi' }] })
    expect(within(panel()).getAllByText('Hi')).toHaveLength(1)
  })

  test('says so when the connection is lost part way through', async () => {
    const { user } = await open({
      'POST /copilot/chat': () => streamOf([{ type: 'tool', name: 'list_deals', arguments: '{}' }]),
    })

    await ask(user, 'Deals?')

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't reach Accountable")
    expect(within(panel()).getByText('Failed')).toBeInTheDocument()
    expect(within(panel()).getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  test('says so when the backend refuses the question', async () => {
    const { user } = await open({ 'POST /copilot/chat': () => refusal(422, 'Check the values and try again.') })

    await ask(user, 'Hi')

    expect(await screen.findByRole('alert')).toHaveTextContent('Check the values and try again.')
  })
})
