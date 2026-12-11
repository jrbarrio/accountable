import { Funnel as Bands, FunnelChart } from 'recharts'

import { shortMoney } from '../../shared/format'
import { stageInfo } from '../stages'
import type { Dashboard } from '../types'
import styles from './Dashboard.module.css'

/** A tapered shape from New to Won. Each band narrows from its own value to the next one's. */
export function Funnel({ funnel }: { funnel: Dashboard['funnel'] }) {
  const all = funnel[0]?.value ?? 0
  const stages = funnel.map(({ stage, value }) => ({
    ...stageInfo(stage),
    value,
    fill: stageInfo(stage).color,
  }))

  return (
    <div className={styles.funnel}>
      <div aria-hidden="true">
        <FunnelChart
          responsive
          accessibilityLayer={false}
          style={{ width: '100%', height: 500 }}
          margin={{ top: 0, right: 0, bottom: 0, left: 0 }}
        >
          {/* The edge, in the panel's color, is the gap between bands */}
          <Bands
            data={stages}
            dataKey="value"
            lastShapeType="rectangle"
            stroke="var(--panel)"
            strokeWidth={3}
            isAnimationActive={false}
          />
        </FunnelChart>
      </div>
      <ol>
        {stages.map(({ id, name, value }) => (
          <li key={id}>
            <strong>{name}</strong>
            <span className="num muted">
              {shortMoney(value)}, {all ? Math.round((value / all) * 100) : 0}%
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
