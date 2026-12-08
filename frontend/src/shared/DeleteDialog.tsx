import { type ReactNode } from 'react'

import { formStyles } from './Form'
import { Modal } from './Modal'

type Props = {
  name: string
  /** Why it can't be deleted, null if it can, undefined while that is being checked */
  refusal: string | null | undefined
  onConfirm: () => void
  onClose: () => void
  deleting?: boolean
  error?: string
  /** The records standing in the way */
  children?: ReactNode
}

/** Asks before deleting, or says what has to go first. */
export function DeleteDialog({ name, refusal, onConfirm, onClose, deleting, error, children }: Props) {
  if (refusal === undefined) {
    return (
      <Modal title={`Delete ${name}?`} onClose={onClose}>
        {error ? <p role="alert">{error}</p> : <p className="muted">Checking what is linked…</p>}
      </Modal>
    )
  }
  if (refusal) {
    return (
      <Modal title="Can't delete yet" onClose={onClose}>
        <div className={formStyles.form}>
          <p>{refusal}</p>
          {children}
          <div className={formStyles.actions}>
            <button type="button" className="button secondary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </Modal>
    )
  }
  return (
    <Modal title={`Delete ${name}?`} onClose={onClose}>
      <div className={formStyles.form}>
        <p>This can't be undone.</p>
        {error && (
          <p role="alert" className={formStyles.refusal}>
            {error}
          </p>
        )}
        <div className={formStyles.actions}>
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="button danger" onClick={onConfirm} disabled={deleting}>
            Delete
          </button>
        </div>
      </div>
    </Modal>
  )
}
