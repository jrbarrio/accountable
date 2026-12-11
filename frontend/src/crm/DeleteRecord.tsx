import { Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'

import { DeleteDialog } from '../shared/DeleteDialog'
import { formatDateTime } from '../shared/format'
import { DeleteActivity } from './activities/DeleteActivity'
import { useDeleteRecord, useRecord } from './api'
import styles from './Record.module.css'
import type { Activity, Contact, Deal, Kind } from './types'

type Linked = {
  delete_refusal: string | null
  contacts?: Contact[]
  deals?: Deal[]
  activities?: Activity[]
}

type Props = {
  kind: Kind
  id: number
  name: string
  onClose: () => void
  onDeleted?: () => void
}

/** Asks before deleting a record. If things are linked to it, lists them so they can be dealt with. */
export function DeleteRecord({ kind, id, name, onClose, onDeleted }: Props) {
  const record = useRecord<Linked>(kind, id)
  const remove = useDeleteRecord(kind, id)
  const [activity, setActivity] = useState<number | null>(null)
  const { contacts = [], deals = [], activities = [] } = record.data ?? {}
  // A contact's timeline also shows their deals' entries, which don't stand in the way.
  const blocking = kind === 'contacts' ? activities.filter((a) => a.contact_id === id) : activities

  const group = (title: string, items: ReactNode[]) =>
    items.length > 0 && (
      <div key={title}>
        <h3>{title}</h3>
        <ul>{items}</ul>
      </div>
    )

  return (
    <DeleteDialog
      name={name}
      refusal={record.data ? record.data.delete_refusal : undefined}
      deleting={remove.isPending}
      error={remove.error?.message ?? record.error?.message}
      onClose={onClose}
      onConfirm={() =>
        remove.mutate(undefined, {
          onSuccess: () => {
            onClose()
            onDeleted?.()
          },
        })
      }
    >
      <div className={styles.blocking}>
        {group(
          'Contacts',
          contacts.map((c) => (
            <li key={c.id}>
              <Link to={`/contacts/${c.id}`} onClick={onClose}>
                {c.name}
              </Link>
            </li>
          )),
        )}
        {group(
          'Deals',
          deals.map((d) => (
            <li key={d.id}>
              <Link to={`/deals/${d.id}`} onClick={onClose}>
                {d.name}
              </Link>
            </li>
          )),
        )}
        {group(
          'Activities',
          blocking.map((a) => (
            <li key={a.id}>
              <span>
                {a.description}{' '}
                <time className="num muted" dateTime={a.happened_at}>
                  {formatDateTime(a.happened_at)}
                </time>
              </span>
              <button
                type="button"
                className="icon-button delete"
                aria-label={`Delete activity: ${a.description}`}
                onClick={() => setActivity(a.id)}
              >
                <Trash2 size={16} />
              </button>
            </li>
          )),
        )}
      </div>
      {activity !== null && <DeleteActivity id={activity} onClose={() => setActivity(null)} />}
    </DeleteDialog>
  )
}
