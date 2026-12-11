import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { showError } from '../../shared/toasts'
import type { Deal, Stage } from '../types'
import { moveDeal, toColumns, totals, useBoard } from './boardState'

vi.mock('../../shared/toasts', () => ({ showError: vi.fn() }))
afterEach(() => vi.unstubAllGlobals())

const TODAY = '2026-12-08'

const deal = (id: number, stage: Stage, value: number, probability: number): Deal => ({
  id,
  name: `Deal ${id}`,
  organization_id: 1,
  organization_name: 'Northwind',
  contact_id: 1,
  contact_name: 'Sam Lee',
  contact_organization_id: 1,
  contact_organization_name: 'Northwind',
  stage,
  value,
  probability,
  expected_revenue: Math.round((value * probability) / 100),
  close_date: '2027-01-20',
  previous_close_date: null,
  is_late: false,
  position: 0,
  added_by: null,
  changed_by: null,
})

const BOARD = [
  deal(1, 'new', 10_000, 10),
  deal(2, 'new', 20_000, 15),
  deal(3, 'new', 30_000, 10),
  deal(4, 'proposal', 60_000, 50),
]

const names = (deals: Deal[], stage: Stage) => toColumns(deals)[stage].map((d) => d.id)

describe('a move on the board (R26, R28)', () => {
  test('changes the stage, probability, order and totals', () => {
    const after = moveDeal(BOARD, { id: 2, stage: 'proposal', position: 1 }, TODAY)

    expect(names(after, 'new')).toEqual([1, 3])
    expect(names(after, 'proposal')).toEqual([4, 2])
    expect(after.find((d) => d.id === 2)).toMatchObject({ probability: 50, expected_revenue: 10_000 })
    expect(totals('new', toColumns(after).new)).toMatchObject({ value: 40_000, expected: 4_000 })
    expect(totals('proposal', toColumns(after).proposal)).toMatchObject({
      count: 2,
      value: 80_000,
      expected: 40_000,
    })
  })

  test('within a column changes only the order, keeping a probability set by hand', () => {
    const after = moveDeal(BOARD, { id: 2, stage: 'new', position: 0 }, TODAY)
    expect(names(after, 'new')).toEqual([2, 1, 3])
    expect(after.find((d) => d.id === 2)!.probability).toBe(15)
  })

  test('to Won closes it today, and moving back restores the expected date (R21)', () => {
    const won = moveDeal(BOARD, { id: 1, stage: 'won', position: 0 }, TODAY)
    expect(won.find((d) => d.id === 1)).toMatchObject({
      probability: 100,
      close_date: TODAY,
      previous_close_date: '2027-01-20',
    })
    const back = moveDeal(won, { id: 1, stage: 'qualified', position: 0 }, TODAY)
    expect(back.find((d) => d.id === 1)).toMatchObject({
      close_date: '2027-01-20',
      previous_close_date: null,
      is_late: false,
    })
  })
})

describe('saving a move', () => {
  /** A backend holding BOARD, which answers a save only when told to */
  function stubBackend() {
    let answer!: (response: Response) => void
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) =>
      init.method === 'GET'
        ? Promise.resolve(Response.json(BOARD))
        : new Promise<Response>((resolve) => (answer = resolve)),
    )
    return (response: Response) => answer(response)
  }

  const board = () => {
    const client = new QueryClient()
    return renderHook(useBoard, {
      wrapper: ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children),
    })
  }

  const shares = (deals: Deal[]) => {
    const columns = toColumns(deals)
    return [totals('new', columns.new).value, totals('proposal', columns.proposal).value]
  }

  test('shows it at once, and a failed save puts it back (R26, R28)', async () => {
    const answer = stubBackend()
    const { result } = board()
    await waitFor(() => expect(result.current.deals).toBeDefined())

    act(() => result.current.move({ id: 2, stage: 'proposal', position: 0 }))
    // No waiting: the board has changed while the save is still unanswered
    expect(names(result.current.deals!, 'proposal')).toEqual([2, 4])
    expect(shares(result.current.deals!)).toEqual([40_000, 80_000])

    await vi.waitFor(() => answer(Response.json({ detail: 'Not today.' }, { status: 500 })))
    await waitFor(() => expect(names(result.current.deals!, 'proposal')).toEqual([4]))
    expect(shares(result.current.deals!)).toEqual([60_000, 60_000])
    expect(showError).toHaveBeenCalledWith('Not today.')
  })
})
