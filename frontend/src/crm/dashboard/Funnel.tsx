import { shortMoney } from '../../shared/format'
import { stageInfo } from '../stages'
import type { Dashboard } from '../types'
import styles from './Dashboard.module.css'

/** A tapered shape from New to Won. Each band narrows from its own value to the next one's. */
export function Funnel({ funnel }: { funnel: Dashboard['funnel'] }) {
  const all = funnel[0]?.value ?? 0
  /** Share of everything that reached New, from 0 to 1 */
  const share = (value: number) => (all ? value / all : 0)

  return (
    <ol className={styles.funnel}>
      {funnel.map(({ stage, value }, index) => {
        const top = share(value) * 100
        const bottom = share((funnel[index + 1] ?? funnel[index]).value) * 100
        const { name, color } = stageInfo(stage)
        return (
          <li key={stage}>
            <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
              <polygon
                fill={color}
                points={`${50 - top / 2},0 ${50 + top / 2},0 ${50 + bottom / 2},10 ${50 - bottom / 2},10`}
              />
            </svg>
            <p>
              <strong>{name}</strong>
              <span className="num muted">
                {shortMoney(value)}, {Math.round(share(value) * 100)}%
              </span>
            </p>
          </li>
        )
      })}
    </ol>
  )
}
