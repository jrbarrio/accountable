import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { StageBar } from './StageBar'
import type { StageTotal } from './types'

const total = (stage: StageTotal['stage'], count: number, value: number): StageTotal => ({
  stage,
  count,
  value,
  expected: 0,
})

const show = (totals: StageTotal[]) =>
  render(<StageBar totals={totals} label={(t, share) => `${t.stage} ${share}%`} />)

describe('the stage bar (R28, R35)', () => {
  test('has a labelled part for each stage with deals, sized by value', () => {
    show([total('new', 1, 25_000), total('qualified', 0, 0), total('proposal', 2, 75_000)])
    const parts = screen.getAllByRole('listitem')
    expect(parts.map((p) => p.textContent)).toEqual(['new 25%', 'proposal 75%'])
    expect(parts.map((p) => p.style.flexGrow)).toEqual(['25000', '75000'])
  })

  test('is hidden with no open deals', () => {
    show([total('new', 0, 0), total('proposal', 0, 0)])
    expect(screen.queryByRole('list')).toBeNull()
  })

  test('copes with open deals worth nothing', () => {
    show([total('new', 2, 0)])
    expect(screen.getByRole('listitem')).toHaveTextContent('new 0%')
  })
})
