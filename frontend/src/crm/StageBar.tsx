import type { ReactNode } from 'react'

import styles from './StageBar.module.css'
import { stageInfo } from './stages'
import type { StageTotal } from './types'

type Props = {
  totals: StageTotal[]
  /** What each part says. `share` is its percentage of the open value. */
  label: (total: StageTotal, share: number) => ReactNode
  className?: string
}

/** The open value as one bar, each stage as wide as its share. */
export function StageBar({ totals, label, className }: Props) {
  const parts = totals.filter((total) => total.count > 0)
  if (parts.length === 0) return null
  const sum = parts.reduce((all, total) => all + total.value, 0)
  return (
    <ul className={className ? `${styles.bar} ${className}` : styles.bar} aria-label="Open value by stage">
      {parts.map((total) => {
        const { color, ink } = stageInfo(total.stage)
        return (
          <li key={total.stage} style={{ flexGrow: total.value, background: color, color: ink }}>
            {label(total, sum ? Math.round((total.value / sum) * 100) : 0)}
          </li>
        )
      })}
    </ul>
  )
}
