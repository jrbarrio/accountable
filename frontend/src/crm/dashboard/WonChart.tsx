import { Bar, BarChart, LabelList, Tooltip, XAxis, YAxis } from 'recharts'

import { plural } from '../../shared/format'
import type { Dashboard } from '../types'
import styles from './Dashboard.module.css'
import { monthPoints, monthTooltip, MonthTable, MonthTick } from './months'

const details = monthTooltip((point) => plural(point.count, 'deal'))

export function WonChart({ months }: { months: Dashboard['months'] }) {
  const points = monthPoints(months)
  return (
    <>
      <div aria-hidden="true" className={styles.fill}>
        <BarChart
          responsive
          accessibilityLayer={false}
          data={points}
          className={styles.chart}
          style={{ width: '100%', height: '100%', minHeight: 320 }}
          margin={{ top: 24, right: 8 }}
          barCategoryGap={3}
        >
          <XAxis
            dataKey="label"
            interval={0}
            height={40}
            tickLine={false}
            stroke="var(--grid)"
            tick={MonthTick}
          />
          <YAxis hide domain={[0, (max: number) => Math.max(max, 1)]} />
          <Tooltip content={details} cursor={{ fill: 'var(--page)' }} isAnimationActive={false} />
          <Bar
            dataKey="count"
            fill="var(--sea)"
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          >
            <LabelList dataKey="count" position="top" className={styles.chartValue} />
          </Bar>
        </BarChart>
      </div>
      <MonthTable points={points} heading="Deals won" value={(point) => String(point.count)} />
    </>
  )
}
