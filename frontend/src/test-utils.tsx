// Shared by the tests of whole screens: a stand-in backend and the app as it starts.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { vi } from 'vitest'

import App from './App'
import type { Activity, Contact, Dashboard, Deal, OrganizationRow } from './crm/types'
import { SessionProvider } from './shared/session'
import { Toasts } from './shared/toasts'

// Tests are signed in unless they say otherwise
export { auth, authChange, lostConnection, SIGNED_IN_AS, signedOut, TOKEN } from './test-supabase'

export type Call = { method: string; path: string; body: unknown }

/**
 * What a route gives back: the JSON to send, a whole Response, or nothing at all (204). Given a
 * function instead, it is called with the request's body and gives that back.
 */
type Route = ((body: unknown, signal?: AbortSignal | null) => unknown) | object | undefined

/** A reply the backend gives when it refuses, in its own words. */
export const refusal = (status: number, detail: string) => Response.json({ detail }, { status })

/**
 * Stands in for the backend. Routes are keyed as "GET /organizations/1". A route that isn't
 * listed is a 404, and `calls` records every request that was made.
 */
export function fakeApi(routes: Record<string, Route>) {
  const calls: Call[] = []
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    const path = url.replace(/^\/api/, '')
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ method, path, body })
    const key = `${method} ${path}`
    if (!(key in routes)) return refusal(404, 'Not found.')
    const route = routes[key]
    const reply = typeof route === 'function' ? route(body, init?.signal) : route
    if (reply instanceof Response) return reply
    return reply === undefined ? new Response(null, { status: 204 }) : Response.json(reply)
  })
  return { calls, sent: (method: string, path: string) => calls.filter((c) => c.method === method && c.path === path) }
}

/** A client that asks once and never holds a request back */
export const testQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false, networkMode: 'always' }, mutations: { networkMode: 'always' } },
  })

/** The whole app, opened at an address, the way main.tsx starts it. */
export function renderApp(path = '/', queryClient = testQueryClient()) {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Toasts>
          <SessionProvider>
            <App />
          </SessionProvider>
        </Toasts>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

export const organization = (about: Partial<OrganizationRow> = {}): OrganizationRow => ({
  id: 1,
  name: 'Northwind Logistics',
  website: 'northwind.example',
  industry: 'Logistics',
  notes: 'Our first customer.',
  contact_count: 1,
  open_deals: 1,
  open_value: 20000,
  added_by: null,
  changed_by: null,
  ...about,
})

export const contact = (about: Partial<Contact> = {}): Contact => ({
  id: 1,
  organization_id: 1,
  organization_name: 'Northwind Logistics',
  name: 'Jane Okafor',
  status: 'customer',
  email: 'jane@northwind.example',
  phone: '555-0100',
  job_title: 'Operations director',
  added_by: null,
  changed_by: null,
  ...about,
})

export const deal = (about: Partial<Deal> = {}): Deal => ({
  id: 1,
  name: 'Website rebuild',
  organization_id: 1,
  organization_name: 'Northwind Logistics',
  contact_id: 1,
  contact_name: 'Jane Okafor',
  contact_organization_id: 1,
  contact_organization_name: 'Northwind Logistics',
  stage: 'proposal',
  value: 20000,
  probability: 50,
  expected_revenue: 10000,
  close_date: '2027-01-15',
  previous_close_date: null,
  is_late: false,
  position: 0,
  added_by: null,
  changed_by: null,
  ...about,
})

export const activity = (about: Partial<Activity> = {}): Activity => ({
  id: 1,
  contact_id: 1,
  contact_name: 'Jane Okafor',
  deal_id: null,
  deal_name: null,
  type: 'call',
  description: 'Talked through the quote',
  happened_at: '2026-12-01T10:00:00Z',
  follow_up_date: null,
  follow_up_status: null,
  done: false,
  added_by: null,
  changed_by: null,
  ...about,
})

export const dashboard = (about: Partial<Dashboard> = {}): Dashboard => ({
  today: '2026-12-09',
  open_value: 100000,
  expected_revenue: 45000,
  won_this_month: 20000,
  won_last_12_months: 90000,
  months: Array.from({ length: 12 }, (_, index) => ({
    month: `2026-${String(index + 1).padStart(2, '0')}-01`,
    value: index === 11 ? 20000 : index * 1000,
    count: index === 11 ? 2 : index % 3,
  })),
  stages: [
    { stage: 'new', count: 1, value: 10000, expected: 1000 },
    { stage: 'qualified', count: 0, value: 0, expected: 0 },
    { stage: 'proposal', count: 2, value: 60000, expected: 30000 },
    { stage: 'negotiation', count: 1, value: 30000, expected: 22500 },
  ],
  funnel: [
    { stage: 'new', value: 120000 },
    { stage: 'qualified', value: 100000 },
    { stage: 'proposal', value: 90000 },
    { stage: 'negotiation', value: 60000 },
    { stage: 'won', value: 40000 },
  ],
  recent: [],
  follow_ups: [],
  ...about,
})

/** Finds a phrase held in more than one element, such as one with a figure in its own font */
export const wholeText = (text: string) => (_: string, element: Element | null) =>
  element?.textContent === text && [...element.children].every((child) => child.textContent !== text)
