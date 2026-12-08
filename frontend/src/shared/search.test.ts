import { expect, test } from 'vitest'

import { compare, matches } from './search'

const row = ['Ordering app build', 'Castellan Foods', '$96,000 96000', 'Negotiation']

test('search matches any text in the row, ignoring case (R7)', () => {
  for (const typed of ['ordering', 'CASTELLAN', 'foods', '$96,000', '96000', 'negot', '  app ', '']) {
    expect(matches(row, typed), typed).toBe(true)
  }
  expect(matches(row, 'proposal')).toBe(false)
})

test('numbers sort by size and text ignores case', () => {
  expect([10, 9, 100].sort(compare)).toEqual([9, 10, 100])
  expect(['beta', 'Alpha', 'Phase 10', 'Phase 2'].sort(compare)).toEqual([
    'Alpha',
    'beta',
    'Phase 2',
    'Phase 10',
  ])
})
