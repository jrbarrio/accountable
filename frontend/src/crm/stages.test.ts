import { expect, test } from 'vitest'

import { compare } from '../shared/search'
import { STAGES, stageRank, statusRank } from './stages'
import type { Stage, Status } from './types'

test('stages sort in pipeline order, not alphabetically (R8)', () => {
  const shuffled: Stage[] = ['won', 'new', 'negotiation', 'lost', 'qualified', 'proposal']
  expect(shuffled.sort((a, b) => compare(stageRank(a), stageRank(b)))).toEqual([
    'new',
    'qualified',
    'proposal',
    'negotiation',
    'won',
    'lost',
  ])
})

test('statuses sort as lead, qualified, customer (R8)', () => {
  const shuffled: Status[] = ['customer', 'lead', 'qualified']
  expect(shuffled.sort((a, b) => compare(statusRank(a), statusRank(b)))).toEqual([
    'lead',
    'qualified',
    'customer',
  ])
})

test('each stage has its usual probability (R19)', () => {
  expect(STAGES.map((s) => s.probability)).toEqual([10, 25, 50, 75, 100, 0])
})
