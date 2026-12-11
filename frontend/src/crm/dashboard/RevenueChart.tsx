import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, Tooltip, XAxis, YAxis } from 'recharts'

import { money, shortMoney } from '../../shared/format'
import type { Dashboard } from '../types'
import styles from './Dashboard.module.css'
import { monthPoints, monthTooltip, MonthTable, MonthTick, type Point } from './months'

const COLOR = 'var(--cerulean)'
const details = monthTooltip((point) => money(point.value))
const line = { stroke: COLOR, strokeWidth: 2, dot: false, activeDot: false, isAnimationActive: false }

export function RevenueChart({ months }: { months: Dashboard['months'] }) {
  const points = monthPoints(months)
  const current = points[points.length - 1]
  const peak = points.reduce((best, point) => (point.value > best.value ? point : best))
  // The best month and this month are named on the chart. The rest show on hover.
  const named: Point[] = [peak, current].filter((point, index, all) => point.value > 0 && all.indexOf(point) === index)
  const falling = current.value < points[points.length - 2].value

  return (
    <>
      <div aria-hidden="true">
        <ComposedChart
          responsive
          accessibilityLayer={false}
          data={points}
          className={styles.chart}
          style={{ width: '100%', height: 300 }}
          margin={{ top: 24, right: 32 }}
        >
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis
            dataKey="label"
            interval={0}
            height={40}
            axisLine={false}
            tickLine={false}
            tick={MonthTick}
            padding={{ left: 12 }}
          />
          <YAxis
            width={48}
            axisLine={false}
            tickLine={false}
            tickFormatter={shortMoney}
            // The library sets this inline, out of the stylesheet's reach
            tick={{ fill: 'var(--axis)' }}
            // Round steps above the best month, or an empty scale to $1,000
            domain={[0, peak.value > 0 ? 'auto' : 1000]}
          />
          <Tooltip content={details} cursor={{ stroke: 'var(--grey)' }} isAnimationActive={false} />
          <Area
            dataKey="value"
            stroke="none"
            fill={COLOR}
            fillOpacity={0.1}
            dot={{ r: 4, fill: COLOR, stroke: 'var(--panel)', strokeWidth: 2, fillOpacity: 1 }}
            // The library's own ring round the hover dot doesn't follow the mode
            activeDot={{ stroke: 'var(--panel)' }}
            isAnimationActive={false}
          />
          <Line dataKey="solid" {...line} />
          <Line dataKey="dashed" strokeDasharray="4 4" {...line} />
          {named.map((point) => (
            <ReferenceDot
              key={point.month}
              x={point.label}
              y={point.value}
              r={0}
              label={{
                value: shortMoney(point.value),
                position: point === current && falling ? 'bottom' : 'top',
                offset: point === current && falling ? 14 : 10,
                className: styles.chartValue,
              }}
            />
          ))}
        </ComposedChart>
      </div>
      <MonthTable points={points} heading="Revenue won" value={(point) => money(point.value)} />
    </>
  )
}
