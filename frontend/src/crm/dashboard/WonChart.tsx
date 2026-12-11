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
      <div aria-hidden="true">
        <BarChart
          responsive
          accessibilityLayer={false}
          data={points}
          className={styles.chart}
          style={{ width: '100%', height: 500 }}
          margin={{ top: 28, right: 0, bottom: 0, left: 0 }}
          barCategoryGap={4}
        >
          <XAxis
            dataKey="label"
            interval={0}
            height={40}
            tickLine={false}
            stroke="var(--grid)"
            tick={(props) => <MonthTick {...props} fit />}
          />
          <YAxis hide domain={[0, (max: number) => Math.max(max, 1)]} />
          <Tooltip
            content={details}
            cursor={{ fill: 'var(--page)', stroke: 'var(--bar-outline)' }}
            isAnimationActive={false}
          />
          <Bar dataKey="count" fill="var(--sea)" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
            <LabelList dataKey="count" position="top" offset={8} className={styles.chartValue} />
          </Bar>
        </BarChart>
      </div>
      <MonthTable points={points} heading="Deals won" value={(point) => String(point.count)} />
    </>
  )
}
