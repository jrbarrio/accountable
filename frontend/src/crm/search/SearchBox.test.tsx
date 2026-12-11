import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { describe, expect, test, vi } from 'vitest'

import { fakeApi, refusal, testQueryClient } from '../../test-utils'
import type { SearchResults } from '../types'
import { SearchBox } from './SearchBox'

const NOTHING: SearchResults = {
  organizations: { total: 0, matches: [] },
  contacts: { total: 0, matches: [] },
  deals: { total: 0, matches: [] },
}

const organizations = (...names: string[]) => ({
  total: names.length,
  matches: names.map((name, index) => ({ id: index + 1, name, industry: 'Software' })),
})

const WAR: SearchResults = {
  organizations: organizations('Tideway Software'),
  contacts: { total: 8, matches: [{ id: 4, name: 'Helen Ward', organization_name: 'Castellan Foods' }] },
  deals: {
    total: 1,
    matches: [{ id: 7, name: 'Warehouse review', organization_name: 'Kestrel Freight', stage: 'proposal' }],
  },
}

function Address() {
  return <p>At {useLocation().pathname}</p>
}

function renderSearch() {
  render(
    <QueryClientProvider client={testQueryClient()}>
      <MemoryRouter>
        <SearchBox />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

const box = () => screen.getByRole('combobox', { name: 'Search organizations, contacts and deals' })
const options = () => screen.getAllByRole('option').map((option) => option.textContent)
const list = () => screen.queryByRole('listbox')

/** A backend that answers each search only when told to */
function heldSearches() {
  const waiting = new Map<string, (reply: Response) => void>()
  vi.stubGlobal(
    'fetch',
    (url: string) =>
      new Promise<Response>((resolve) => waiting.set(new URLSearchParams(url.split('?')[1]).get('q')!, resolve)),
  )
  return {
    asked: () => [...waiting.keys()],
    answer: (typed: string, results: SearchResults) => waiting.get(typed)!(Response.json(results)),
  }
}

describe('the results (R47)', () => {
  test('come in groups, with a second line each and how many more there are', async () => {
    fakeApi({ 'GET /search?q=war': WAR })
    const user = renderSearch()

    await user.type(box(), 'war')

    const contacts = await screen.findByRole('group', { name: 'Contacts' })
    expect(within(contacts).getByRole('option')).toHaveTextContent('Helen WardCastellan Foods')
    expect(within(contacts).getByText('7 more')).toBeInTheDocument()
    expect(options()).toEqual([
      'Tideway SoftwareSoftware',
      'Helen WardCastellan Foods',
      'Warehouse reviewKestrel Freight · Proposal',
    ])
    expect(screen.getAllByRole('group')).toHaveLength(3)
    expect(screen.getAllByText(/ more$/)).toHaveLength(1)
  })

  test('leave out a kind with no matches', async () => {
    fakeApi({ 'GET /search?q=tide': { ...NOTHING, organizations: organizations('Tideway Software') } })
    const user = renderSearch()

    await user.type(box(), 'tide')

    expect(await screen.findByRole('group', { name: 'Organizations' })).toBeInTheDocument()
    expect(screen.getAllByRole('group')).toHaveLength(1)
  })

  test('are asked for without the spaces around the text, and not at all for spaces alone', async () => {
    const { calls } = fakeApi({ 'GET /search?q=R%26D': NOTHING })
    const user = renderSearch()

    await user.type(box(), '   ')
    expect(list()).not.toBeInTheDocument()
    expect(calls).toEqual([])

    await user.type(box(), 'R&D ')
    expect(await screen.findByText('No matches for “R&D”.')).toBeInTheDocument()
    expect(calls.at(-1)!.path).toBe('/search?q=R%26D')
  })

  test('say they are being searched for until they arrive', async () => {
    const searches = heldSearches()
    const user = renderSearch()

    await user.type(box(), 'w')
    expect(await screen.findByText('Searching…')).toBeInTheDocument()
    await waitFor(() => expect(searches.asked()).toEqual(['w']))
    searches.answer('w', WAR)

    expect(await screen.findByRole('option', { name: /Helen Ward/ })).toBeInTheDocument()
    expect(screen.queryByText('Searching…')).not.toBeInTheDocument()
  })

  test('say when the search fails', async () => {
    fakeApi({ 'GET /search?q=w': refusal(500, 'Boom.') })
    const user = renderSearch()

    await user.type(box(), 'w')

    expect(await screen.findByText("Couldn't search. Check your connection, then try again.")).toBeInTheDocument()
  })

  test('are not replaced by a late reply to earlier typing', async () => {
    const searches = heldSearches()
    const user = renderSearch()
    await user.type(box(), 'wa')
    await waitFor(() => expect(searches.asked()).toEqual(['w', 'wa']))

    searches.answer('wa', { ...NOTHING, organizations: organizations('Newer') })
    expect(await screen.findByRole('option', { name: /Newer/ })).toBeInTheDocument()
    searches.answer('w', { ...NOTHING, organizations: organizations('Older') })
    // Long enough for the late reply to be read
    await new Promise((resolve) => setTimeout(resolve, 20))

    expect(options()).toEqual(['NewerSoftware'])
  })
})

describe('choosing a result (R47)', () => {
  const opened = async () => {
    fakeApi({ 'GET /search?q=war': WAR })
    const user = renderSearch()
    await user.type(box(), 'war')
    await screen.findByRole('option', { name: /Helen Ward/ })
    return user
  }
  const highlighted = () => screen.getAllByRole('option').filter((option) => option.hasAttribute('data-highlighted'))

  const expectOpened = (path: string) => {
    expect(screen.getByText(`At ${path}`)).toBeInTheDocument()
    expect(box()).toHaveValue('')
    expect(list()).not.toBeInTheDocument()
  }

  test('Enter opens the first, which is highlighted from the start', async () => {
    const user = await opened()
    await waitFor(() => expect(highlighted()).toHaveLength(1))
    expect(highlighted()[0]).toHaveTextContent('Tideway Software')

    await user.keyboard('{Enter}')

    expectOpened('/organizations/1')
  })

  test('the arrow keys move the highlight', async () => {
    const user = await opened()

    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}')
    expect(highlighted()[0]).toHaveTextContent('Helen Ward')
    await user.keyboard('{Enter}')

    expectOpened('/contacts/4')
  })

  test('a click opens it', async () => {
    const user = await opened()

    await user.click(screen.getByRole('option', { name: /Warehouse review/ }))

    expectOpened('/deals/7')
  })

  test('Escape closes the list and keeps the text, and typing opens it again', async () => {
    const user = await opened()

    await user.keyboard('{Escape}')
    expect(list()).not.toBeInTheDocument()
    expect(box()).toHaveValue('war')
    expect(screen.getByText('At /')).toBeInTheDocument()

    await user.type(box(), '{Backspace}r')
    expect(await screen.findByRole('option', { name: /Helen Ward/ })).toBeInTheDocument()
  })

  test('Enter with nothing to open closes the list and keeps the text, and a click shows it again', async () => {
    const searches = heldSearches()
    const user = renderSearch()
    await user.type(box(), 'w')
    expect(await screen.findByText('Searching…')).toBeInTheDocument()
    await waitFor(() => expect(searches.asked()).toEqual(['w']))

    await user.keyboard('{Enter}')

    await waitFor(() => expect(list()).not.toBeInTheDocument())
    expect(box()).toHaveValue('w')
    expect(screen.getByText('At /')).toBeInTheDocument()

    searches.answer('w', WAR)
    await user.click(box())
    expect(await screen.findByRole('option', { name: /Helen Ward/ })).toBeInTheDocument()
  })

  test('a click elsewhere closes the list', async () => {
    const user = await opened()

    await user.click(screen.getByText('At /'))

    await waitFor(() => expect(list()).not.toBeInTheDocument())
  })
})
