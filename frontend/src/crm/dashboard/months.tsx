// What the two monthly charts share.
import type { TooltipContentProps, XAxisTickContentProps } from 'recharts'

import { parseDate } from '../../shared/format'
import type { Dashboard } from '../types'
import styles from './Dashboard.module.css'

const short = new Intl.DateTimeFormat('en-US', { month: 'short' })
const long = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })

export type Point = ReturnType<typeof monthPoints>[number]

/** The twelve months, oldest first. The last is this month, which isn't over. */
export function monthPoints(months: Dashboard['months']) {
  const current = months.length - 1
  return months.map(({ month, value, count }, index) => ({
    month,
    label: short.format(parseDate(month)),
    title: long.format(parseDate(month)) + (index === current ? ', to date' : ''),
    value,
    count,
    // The line is drawn in two parts, dashed into the month that isn't over
    solid: index < current ? value : null,
    dashed: index >= current - 1 ? value : null,
  }))
}

/** `fit` keeps "to date" inside a chart with no side margins, where `width` is the whole chart */
export function MonthTick({ x, y, width, payload, index, fit }: XAxisTickContentProps & { fit?: boolean }) {
  return (
    <text x={x} y={y} dy={12} textAnchor="middle">
      {payload.value}
      {index === 11 && (
        // "to date" is about 50px wide
        <tspan x={fit ? Math.min(Number(x), Number(width) - 26) : x} dy={16}>
          to date
        </tspan>
      )}
    </text>
  )
}

export const monthTooltip =
  (value: (point: Point) => string) =>
  ({ active, payload }: TooltipContentProps) => {
    const point = payload?.[0]?.payload as Point | undefined
    if (!active || !point) return null
    return (
      <div className={styles.tooltip}>
        <p className="num">{point.title}</p>
        <p className="num">{value(point)}</p>
      </div>
    )
  }

/** The same figures as the chart, for screen readers */
export function MonthTable(props: { points: Point[]; heading: string; value: (point: Point) => string }) {
  return (
    <div className="visually-hidden">
      <table>
        <thead>
          <tr>
            <th>Month</th>
            <th>{props.heading}</th>
          </tr>
        </thead>
        <tbody>
          {props.points.map((point) => (
            <tr key={point.month}>
              <td>{point.title}</td>
              <td>{props.value(point)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
