import { money, plural } from '../../shared/format'
import type { Dashboard } from '../types'
import styles from './Dashboard.module.css'

export function Figures({ data }: { data: Dashboard }) {
  const open = data.stages.reduce((count, stage) => count + stage.count, 0)
  const won = data.months.reduce((count, month) => count + month.count, 0)
  const figures = [
    ['Open pipeline', data.open_value, plural(open, 'deal')],
    ['Expected revenue', data.expected_revenue, 'From open deals'],
    ['Won this month', data.won_this_month, plural(data.months.at(-1)!.count, 'deal')],
    ['Won, 12 months', data.won_last_12_months, plural(won, 'deal')],
  ] as const

  return (
    <dl className={styles.figures}>
      {figures.map(([label, value, note]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className="num">{money(value)}</dd>
          <dd className="muted">{note}</dd>
        </div>
      ))}
    </dl>
  )
}
