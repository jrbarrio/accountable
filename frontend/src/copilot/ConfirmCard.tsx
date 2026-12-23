import styles from './Copilot.module.css'
import type { CardState, ChangeResult, ProposedChange } from './types'

type Props = {
  lines: ProposedChange[]
  state: CardState
  results: ChangeResult[]
  onConfirm: () => void
  onCancel: () => void
}

const OUTCOME = { applied: 'Done', refused: 'Refused', not_tried: 'Not tried' }

function Outcome({ result }: { result: ChangeResult | undefined }) {
  if (!result) return null
  return (
    <span className={result.status === 'refused' ? styles.failed : 'muted'}>
      {OUTCOME[result.status]}
      {result.detail && `: ${result.detail}`}
    </span>
  )
}

function heading(state: CardState, results: ChangeResult[]) {
  if (state === 'cancelled') return 'Cancelled'
  if (state === 'done') return results.every((result) => result.status === 'applied') ? 'Done' : 'Stopped'
  return 'Confirm changes'
}

/** What the Copilot wants to change, in words, until the person confirms or cancels it */
export function ConfirmCard({ lines, state, results, onConfirm, onCancel }: Props) {
  return (
    <section className={styles.card} aria-label="Changes to confirm">
      <h3 className={styles.cardTitle}>{heading(state, results)}</h3>
      <ul className={styles.changes}>
        {lines.map((line, index) => (
          <li key={index}>
            <span>{line.words}</span>
            {state === 'done' && <Outcome result={results[index]} />}
          </li>
        ))}
      </ul>
      {state === 'waiting' && (
        <div className={styles.actions}>
          <button type="button" className="button secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="button" onClick={onConfirm}>
            Confirm
          </button>
        </div>
      )}
      {state === 'working' && <p className="muted">Working…</p>}
    </section>
  )
}
