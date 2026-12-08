import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'

import { api } from '../../shared/client'
import { today } from '../../shared/format'
import { showError } from '../../shared/toasts'
import { useDeals } from '../api'
import { isOpen, STAGES, stageInfo } from '../stages'
import type { Deal, Stage, StageTotal } from '../types'

export type Move = { id: number; stage: Stage; position: number }

export type Columns = Record<Stage, Deal[]>

/** The deals by stage. The list arrives in board order, which each column keeps. */
export function toColumns(deals: Deal[]): Columns {
  const columns = Object.fromEntries(STAGES.map((s) => [s.id, [] as Deal[]])) as Columns
  for (const deal of deals) columns[deal.stage].push(deal)
  return columns
}

export function totals(stage: Stage, deals: Deal[]): StageTotal {
  return {
    stage,
    count: deals.length,
    value: deals.reduce((sum, deal) => sum + deal.value, 0),
    expected: deals.reduce((sum, deal) => sum + deal.expected_revenue, 0),
  }
}

/** A deal as the backend will leave it after reaching another stage (see crm/rules.py). */
function atStage(deal: Deal, stage: Stage, on: string): Deal {
  if (stage === deal.stage) return deal
  const probability = stageInfo(stage).probability
  let { close_date, previous_close_date } = deal
  if (!isOpen(stage)) {
    if (isOpen(deal.stage)) previous_close_date = close_date
    close_date = on
  } else if (!isOpen(deal.stage)) {
    close_date = previous_close_date ?? close_date
    previous_close_date = null
  }
  return {
    ...deal,
    stage,
    probability,
    close_date,
    previous_close_date,
    expected_revenue: Math.round((deal.value * probability) / 100),
    is_late: isOpen(stage) && close_date < on,
  }
}

/** The whole list after one card is dropped at `position` in a column. */
export function moveDeal(deals: Deal[], { id, stage, position }: Move, on: string): Deal[] {
  const moved = deals.find((deal) => deal.id === id)
  if (!moved) return deals
  const columns = toColumns(deals.filter((deal) => deal.id !== id))
  columns[stage].splice(position, 0, atStage(moved, stage, on))
  return STAGES.flatMap((s) => columns[s.id])
}

/**
 * The board's deals. A drop shows at once and is then saved. Once nothing is left to save, the
 * board shows the server's deals again, so a card whose save failed goes back.
 */
export function useBoard() {
  const queryClient = useQueryClient()
  const { data, isError } = useDeals()
  const [unsaved, setUnsaved] = useState<Deal[] | null>(null)

  const save = useMutation({
    mutationKey: ['move'],
    // One at a time, in the order the cards were dropped
    scope: { id: 'move' },
    mutationFn: ({ id, stage, position }: Move) =>
      api(`/deals/${id}/move`, 'POST', { stage, position }),
    onError: (error) => showError(error.message),
    onSettled: async () => {
      await queryClient.invalidateQueries()
      if (queryClient.isMutating({ mutationKey: ['move'] }) === 1) setUnsaved(null)
    },
  })

  const deals = unsaved ?? data
  const move = (change: Move) => {
    if (!deals) return
    // Set here, during the drop: waiting for the query to report it would flash the old order
    setUnsaved(moveDeal(deals, change, today()))
    save.mutate(change)
  }
  return { deals, isError, move }
}
