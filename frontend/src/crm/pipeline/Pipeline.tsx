import { useState } from 'react'

import { money } from '../../shared/format'
import { DealForm } from '../deals/DealForm'
import { StageBar } from '../StageBar'
import { isOpen, STAGES, stageInfo } from '../stages'
import type { Stage } from '../types'
import { Board } from './Board'
import { totals, useBoard } from './boardState'
import styles from './Pipeline.module.css'

export function Pipeline() {
  const { deals, isError, move } = useBoard()
  const [adding, setAdding] = useState<Stage | null>(null)

  if (!deals) {
    return (
      <>
        <h1>Pipeline</h1>
        {isError && (
          <p role="alert">Couldn't load deals. Check that Accountable is still running, then reload.</p>
        )}
      </>
    )
  }

  const stages = STAGES.filter((s) => isOpen(s.id)).map((s) =>
    totals(
      s.id,
      deals.filter((deal) => deal.stage === s.id),
    ),
  )
  const value = stages.reduce((sum, stage) => sum + stage.value, 0)
  const expected = stages.reduce((sum, stage) => sum + stage.expected, 0)
  const anyOpen = stages.some((stage) => stage.count > 0)

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <div>
          <h1>Pipeline</h1>
          <dl className={styles.totals}>
            <div>
              <dt>Open deals</dt>
              <dd className="num">{money(value)}</dd>
            </div>
            <div>
              <dt>Expected revenue</dt>
              <dd className="num">{money(expected)}</dd>
            </div>
          </dl>
        </div>
        {anyOpen && (
          <div>
            <p className={`muted ${styles.caption}`}>Where the open value sits</p>
            <StageBar
              totals={stages}
              label={(total, share) => (
                <span className={styles.share}>
                  {stageInfo(total.stage).name} {share}%
                </span>
              )}
            />
          </div>
        )}
      </div>
      <Board deals={deals} onMove={move} onAdd={setAdding} />
      {adding && <DealForm initial={{ stage: adding }} onClose={() => setAdding(null)} />}
    </div>
  )
}
