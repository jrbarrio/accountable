import { useId, type FormEvent, type ReactNode } from 'react'

import styles from './Form.module.css'

type FieldProps = {
  label: string
  error?: string
  hint?: string
  children: (control: {
    id: string
    'aria-invalid': boolean
    'aria-describedby': string | undefined
  }) => ReactNode
}

/** A labelled control with its error underneath. */
export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} className={error ? styles.error : 'muted'}>
          {note}
        </p>
      )}
    </div>
  )
}

export const formStyles = styles

/**
 * A form whose submit stays its own. Events travel up React's tree even out of a dialog, so a
 * form opened from inside another would otherwise submit both.
 */
export function Form({ onSubmit, children }: { onSubmit: (event: FormEvent) => void; children: ReactNode }) {
  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onSubmit(event)
      }}
    >
      {children}
    </form>
  )
}

type ActionsProps = {
  saving: boolean
  onCancel: () => void
  label?: string
  /** Why the save was refused, in the backend's words */
  error?: string
}

export function FormActions({ saving, onCancel, label = 'Save', error }: ActionsProps) {
  return (
    <>
      {error && (
        <p role="alert" className={styles.refusal}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="button" className="button secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="button" disabled={saving}>
          {label}
        </button>
      </div>
    </>
  )
}
