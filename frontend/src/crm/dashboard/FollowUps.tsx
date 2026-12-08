import { Link } from 'react-router'

import { formatDay } from '../../shared/format'
import { DoneCheckbox } from '../activities/DoneCheckbox'
import { activityRecord } from '../activities/kinds'
import type { Activity } from '../types'
import styles from './Dashboard.module.css'

const GROUPS = [
  { status: 'overdue', title: 'Overdue', badge: 'alert', empty: 'Nothing overdue.' },
  { status: 'today', title: 'Today', badge: 'today', empty: 'Nothing due today.' },
  { status: 'upcoming', title: 'Upcoming', badge: 'plain', empty: 'Nothing coming up.' },
] as const

function openingSentence(overdue: number, today: number) {
  const are = (count: number) => (count === 1 ? 'is' : 'are')
  const followUps = (count: number) => `${count} ${count === 1 ? 'follow-up' : 'follow-ups'}`
  if (overdue && today) {
    return `${followUps(overdue)} ${are(overdue)} overdue and ${today} ${are(today)} due today.`
  }
  if (overdue) return `${followUps(overdue)} ${are(overdue)} overdue.`
  if (today) return `${followUps(today)} ${are(today)} due today.`
  return 'Nothing is due today.'
}

/** What needs chasing: the first thing on the dashboard. Takes every follow-up not yet done. */
export function FollowUps({ followUps }: { followUps: Activity[] }) {
  const [overdue, today, upcoming] = GROUPS.map((group) =>
    followUps.filter((activity) => activity.follow_up_status === group.status),
  )
  const items = { overdue, today, upcoming }

  return (
    <>
      <h1 className={styles.sentence}>{openingSentence(overdue.length, today.length)}</h1>
      <div className={`panel ${styles.chase}`}>
        {GROUPS.map(({ status, title, badge, empty }) => (
          <section key={status} className={styles[status]} aria-label={title}>
            <h2>
              <span className={`badge ${badge}`}>{title}</span>
              <span className="num muted">{items[status].length}</span>
            </h2>
            {items[status].length === 0 ? (
              <p className={`muted ${styles.none}`}>{empty}</p>
            ) : (
              <ul>
                {items[status].map((activity) => {
                  const record = activityRecord(activity)
                  return (
                    <li key={activity.id}>
                      <DoneCheckbox activity={activity} />
                      <div>
                        <p>{activity.description}</p>
                        {/* #log opens the record with the activity box ready to type in */}
                        <Link to={`${record.path}#log`}>{record.name}</Link>
                      </div>
                      <time className="num" dateTime={activity.follow_up_date!}>
                        {formatDay(activity.follow_up_date!)}
                      </time>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        ))}
      </div>
    </>
  )
}
