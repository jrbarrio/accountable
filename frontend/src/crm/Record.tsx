import { Pencil, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'

import type { ApiError } from '../shared/client'
import { NotFound } from '../shared/NotFound'
import { recordedBy } from '../shared/people'
import styles from './Record.module.css'
import type { Authored } from './types'

type HeaderProps = {
  title: string
  badge?: ReactNode
  subtitle?: ReactNode
  onEdit: () => void
  onDelete: () => void
}

export function RecordHeader({ title, badge, subtitle, onEdit, onDelete }: HeaderProps) {
  return (
    <header className={styles.header}>
      <div>
        <div className={styles.title}>
          <h1>{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      <div className={styles.buttons}>
        <button type="button" className="button secondary" onClick={onEdit}>
          <Pencil size={16} aria-hidden />
          Edit
        </button>
        <button type="button" className="button secondary" onClick={onDelete}>
          <Trash2 size={16} aria-hidden />
          Delete
        </button>
      </div>
    </header>
  )
}

/** What a record page shows before it has its record. */
export function RecordState({ id, what, error }: { id: number; what: string; error: ApiError | null }) {
  if (!Number.isSafeInteger(id) || error?.status === 404) return <NotFound what={what} />
  if (error) {
    return (
      <p role="alert" className="panel">
        Couldn't load this {what}. Check your connection, then reload.
      </p>
    )
  }
  return <p className="muted">Loading…</p>
}

/** A panel with a heading and an optional button beside it. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel" aria-label={title}>
      <header className={styles.sectionHeader}>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  )
}

/** The rows every record's details end with */
export const authorship = (record: Authored): [string, ReactNode][] => [
  ['Added by', recordedBy(record.added_by)],
  ['Last changed by', recordedBy(record.changed_by)],
]

/** Labelled values; empty ones show a dash. */
export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className={styles.details}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || <span className="muted">–</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

export const recordStyles = styles
