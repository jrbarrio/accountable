import { Link } from 'react-router'

import { formatDay, toPlainDate } from '../../shared/format'
import { activityRecord, ACTIVITY_TYPES } from '../activities/kinds'
import type { Activity } from '../types'
import styles from './Dashboard.module.css'

export function RecentActivity({ activities }: { activities: Activity[] }) {
  if (activities.length === 0) return <p className="muted">Nothing logged yet.</p>
  return (
    <ul className={styles.recent}>
      {activities.map((activity) => {
        const record = activityRecord(activity)
        return (
          <li key={activity.id}>
            <span className="muted">{ACTIVITY_TYPES[activity.type].name}</span>
            <div>
              <p>{activity.description}</p>
              <Link to={record.path}>{record.name}</Link>
            </div>
            <time className="num muted" dateTime={activity.happened_at}>
              {formatDay(toPlainDate(new Date(activity.happened_at)))}
            </time>
          </li>
        )
      })}
    </ul>
  )
}
