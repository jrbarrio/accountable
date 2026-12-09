import { render, screen } from '@testing-library/react'
import type { TooltipContentProps, XAxisTickContentProps } from 'recharts'
import { describe, expect, test } from 'vitest'

import { dashboard } from '../../test-utils'
import { monthPoints, monthTooltip, MonthTable, MonthTick, type Point } from './months'

const points = monthPoints(dashboard().months)

describe('the twelve months', () => {
  test('are labelled, with the last one marked as not over yet', () => {
    expect(points).toHaveLength(12)
    expect(points[0]).toMatchObject({ month: '2026-01-01', label: 'Jan', title: 'January 2026' })
    expect(points[11]).toMatchObject({ label: 'Dec', title: 'December 2026, to date' })
  })

  test('draw as a solid line, dashed from the last full month into the current one', () => {
    expect(points[9].solid).toBe(points[9].value)
    expect(points[10].solid).toBe(points[10].value)
    expect(points[11].solid).toBeNull()
    expect(points[9].dashed).toBeNull()
    expect(points[10].dashed).toBe(points[10].value)
    expect(points[11].dashed).toBe(points[11].value)
  })
})

describe('a month on the axis', () => {
  const tick = (index: number, fit?: boolean) =>
    render(
      <svg>
        <MonthTick
          {...({ x: 100, y: 10, width: 110, index, payload: { value: 'Dec' } } as unknown as XAxisTickContentProps)}
          fit={fit}
        />
      </svg>,
    )

  test('names only the last one "to date"', () => {
    tick(3)
    expect(screen.getByText('Dec')).toBeInTheDocument()
    expect(screen.queryByText('to date')).not.toBeInTheDocument()
  })

  test('the last one carries "to date" beneath it', () => {
    tick(11)
    expect(screen.getByText('to date')).toHaveAttribute('x', '100')
  })

  test('in a chart with no side margins, "to date" is kept inside it', () => {
    tick(11, true)
    expect(screen.getByText('to date')).toHaveAttribute('x', '84')
  })
})

describe('the hover details', () => {
  const details = monthTooltip((point) => `${point.count} won`)
  const show = (props: Partial<TooltipContentProps>) => render(<>{details(props as unknown as TooltipContentProps)}</>)

  test('give the month and its figure', () => {
    const point: Point = points[11]
    show({ active: true, payload: [{ payload: point }] as unknown as TooltipContentProps['payload'] })

    expect(screen.getByText('December 2026, to date')).toBeInTheDocument()
    expect(screen.getByText('2 won')).toBeInTheDocument()
  })

  test('show nothing when nothing is hovered', () => {
    const { container } = show({ active: false, payload: [] })
    expect(container).toBeEmptyDOMElement()
  })

  test('show nothing for a hover with no month behind it', () => {
    const { container } = show({ active: true, payload: [] })
    expect(container).toBeEmptyDOMElement()
  })
})

test('the same figures are there for a screen reader, month by month', () => {
  render(<MonthTable points={points} heading="Deals won" value={(point) => String(point.count)} />)

  expect(screen.getByRole('columnheader', { name: 'Deals won' })).toBeInTheDocument()
  expect(screen.getAllByRole('row')).toHaveLength(13)
  expect(screen.getByRole('row', { name: /December 2026, to date/ })).toHaveTextContent('2')
})
