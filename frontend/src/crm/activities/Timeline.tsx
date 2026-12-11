import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { formatDate, formatDateTime } from '../../shared/format'
import { Modal } from '../../shared/Modal'
import { recordedBy } from '../../shared/people'
import type { Activity } from '../types'
import styles from './Activities.module.css'
import { ActivityForm } from './ActivityForm'
import { DeleteActivity } from './DeleteActivity'
import { DoneCheckbox } from './DoneCheckbox'
import { ACTIVITY_TYPES } from './kinds'

type Props = {
  activities: Activity[]
  /** On a contact's page, name the deal an entry came from */
  showDeal?: boolean
}

export function Timeline({ activities, showDeal }: Props) {
  const [editing, setEditing] = useState<Activity | null>(null)
  const [deleting, setDeleting] = useState<Activity | null>(null)

  if (activities.length === 0) return <p className="muted">Nothing logged yet.</p>

  return (
    <>
      <ol className={styles.timeline}>
        {activities.map((activity) => {
          const { name, icon: Icon } = ACTIVITY_TYPES[activity.type]
          const overdue = !activity.done && activity.follow_up_status === 'overdue'
          const dueToday = !activity.done && activity.follow_up_status === 'today'
          return (
            <li key={activity.id}>
              <span className={styles.type}>
                <Icon size={16} aria-hidden />
                {name}
              </span>
              <div>
                <p className={styles.description}>{activity.description}</p>
                <p className="muted">
                  <time className="num" dateTime={activity.happened_at}>
                    {formatDateTime(activity.happened_at)}
                  </time>
                  {showDeal && activity.deal_id !== null && (
                    <>
                      {' '}
                      on <Link to={`/deals/${activity.deal_id}`}>{activity.deal_name}</Link>
                    </>
                  )}
                  {' · '}
                  {recordedBy(activity.added_by)}
                </p>
                {activity.follow_up_date && (
                  <div className={styles.due}>
                    <DoneCheckbox activity={activity} />
                    <span className={activity.done ? styles.done : undefined}>
                      Follow up{' '}
                      <time className="num" dateTime={activity.follow_up_date}>
                        {formatDate(activity.follow_up_date)}
                      </time>
                    </span>
                    {overdue && <span className="badge alert">Overdue</span>}
                    {dueToday && <span className="badge today">Today</span>}
                  </div>
                )}
              </div>
              <div className={styles.actions}>
                {activity.type !== 'stage' && (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Edit activity: ${activity.description}`}
                    onClick={() => setEditing(activity)}
                  >
                    <Pencil size={16} />
                  </button>
                )}
                <button
                  type="button"
                  className="icon-button delete"
                  aria-label={`Delete activity: ${activity.description}`}
                  onClick={() => setDeleting(activity)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          )
        })}
      </ol>
      {editing && (
        <Modal title="Edit activity" onClose={() => setEditing(null)}>
          <ActivityForm activity={editing} onDone={() => setEditing(null)} />
        </Modal>
      )}
      {deleting && <DeleteActivity id={deleting.id} onClose={() => setDeleting(null)} />}
    </>
  )
}
