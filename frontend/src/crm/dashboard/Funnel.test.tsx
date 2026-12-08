import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import type { Dashboard } from '../types'
import { Funnel } from './Funnel'

const funnel = (...values: number[]): Dashboard['funnel'] =>
  (['new', 'qualified', 'proposal', 'negotiation', 'won'] as const).map((stage, index) => ({
    stage,
    value: values[index],
  }))

const rows = () => screen.getAllByRole('listitem').map((row) => row.textContent)

describe('the sales funnel (R36)', () => {
  test('shows each stage with its value and share of New', () => {
    render(<Funnel funnel={funnel(200_000, 150_000, 100_000, 60_000, 25_000)} />)
    expect(rows()).toEqual([
      'New$200K, 100%',
      'Qualified$150K, 75%',
      'Proposal$100K, 50%',
      'Negotiation$60K, 30%',
      'Won$25K, 13%',
    ])
  })

  test('shows zeros, not errors, when there are no deals', () => {
    const { container } = render(<Funnel funnel={funnel(0, 0, 0, 0, 0)} />)
    expect(rows()).toEqual(['New$0, 0%', 'Qualified$0, 0%', 'Proposal$0, 0%', 'Negotiation$0, 0%', 'Won$0, 0%'])
    expect(container.innerHTML).not.toContain('NaN')
  })
})
