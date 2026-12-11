import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, test } from 'vitest'

import type { Activity } from '../types'
import { FollowUps } from './FollowUps'

let nextId = 1

const followUp = (status: Activity['follow_up_status'], about: Partial<Activity> = {}): Activity => ({
  id: nextId++,
  contact_id: 4,
  contact_name: 'Sam Lee',
  deal_id: null,
  deal_name: null,
  type: 'call',
  description: `Call ${nextId}`,
  happened_at: '2026-12-01T10:00:00Z',
  follow_up_date: '2026-12-08',
  follow_up_status: status,
  done: false,
  added_by: null,
  changed_by: null,
  ...about,
})

const show = (followUps: Activity[]) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <FollowUps followUps={followUps} />
      </MemoryRouter>
    </QueryClientProvider>,
  )

const many = (count: number, status: Activity['follow_up_status']) =>
  Array.from({ length: count }, () => followUp(status))

describe('the opening sentence (R37)', () => {
  test.each([
    [0, 0, 'Nothing is due today.'],
    [1, 0, '1 follow-up is overdue.'],
    [3, 0, '3 follow-ups are overdue.'],
    [0, 1, '1 follow-up is due today.'],
    [0, 2, '2 follow-ups are due today.'],
    [1, 1, '1 follow-up is overdue and 1 is due today.'],
    [3, 2, '3 follow-ups are overdue and 2 are due today.'],
  ])('with %i overdue and %i today', (overdue, today, sentence) => {
    show([...many(overdue, 'overdue'), ...many(today, 'today'), ...many(4, 'upcoming')])
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(sentence)
  })
})

describe('the follow-up columns (R32, R37)', () => {
  test('an empty column says so', () => {
    show([])
    expect(screen.getByText('Nothing overdue.')).toBeInTheDocument()
    expect(screen.getByText('Nothing due today.')).toBeInTheDocument()
    expect(screen.getByText('Nothing coming up.')).toBeInTheDocument()
  })

  test('each has a checkbox and a link that opens the record ready to log', () => {
    show([
      followUp('overdue', { description: 'Send the quote', deal_id: 7, deal_name: 'Brand refresh', contact_id: null }),
      followUp('today', { description: 'Confirm Thursday' }),
    ])
    const overdue = within(screen.getByRole('region', { name: 'Overdue' }))
    expect(overdue.getByRole('checkbox', { name: 'Done: Send the quote' })).not.toBeChecked()
    expect(overdue.getByRole('link', { name: 'Brand refresh' })).toHaveAttribute('href', '/deals/7#log')

    const today = within(screen.getByRole('region', { name: 'Today' }))
    expect(today.getByRole('link', { name: 'Sam Lee' })).toHaveAttribute('href', '/contacts/4#log')
    expect(today.getByText('Dec 8')).toBeInTheDocument()
  })
})
