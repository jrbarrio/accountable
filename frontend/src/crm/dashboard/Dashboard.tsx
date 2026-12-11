import { money, plural } from '../../shared/format'
import { useDashboard } from '../api'
import { StageBar } from '../StageBar'
import { stageInfo } from '../stages'
import styles from './Dashboard.module.css'
import { Figures } from './Figures'
import { FollowUps } from './FollowUps'
import { Funnel } from './Funnel'
import { RecentActivity } from './RecentActivity'
import { RevenueChart } from './RevenueChart'
import { WonChart } from './WonChart'

export function Dashboard() {
  const { data, isError } = useDashboard()

  if (!data) {
    return isError ? <p role="alert">Couldn't load the dashboard. Check your connection, then reload.</p> : null
  }

  return (
    <>
      <FollowUps followUps={data.follow_ups} />

      <div className={`panel ${styles.hero}`}>
        <Figures data={data} />
        <section aria-label="Revenue won by month">
          <h2 className={styles.title}>Revenue won by month</h2>
          <RevenueChart months={data.months} />
        </section>
      </div>

      <section className="panel" aria-label="Open pipeline by stage">
        <h2 className={styles.title}>Open pipeline by stage</h2>
        {data.stages.some((stage) => stage.count > 0) ? (
          <StageBar
            className={styles.stages}
            totals={data.stages}
            label={({ stage, count, value, expected }) => (
              <>
                <span>
                  {stageInfo(stage).name}, {plural(count, 'deal')}
                </span>
                <strong className="num">{money(value)}</strong>
                <span>
                  <span className="num">{money(expected)}</span> expected
                </span>
              </>
            )}
          />
        ) : (
          <p className="muted">No open deals.</p>
        )}
      </section>

      <div className={styles.trio}>
        <section className="panel" aria-label="Deals won by month">
          <h2 className={styles.title}>Deals won by month</h2>
          <WonChart months={data.months} />
        </section>
        <section className="panel" aria-label="Sales funnel">
          <h2 className={styles.title}>Sales funnel</h2>
          <Funnel funnel={data.funnel} />
        </section>
        <section className="panel" aria-label="Recent activity">
          <h2 className={styles.title}>Recent activity</h2>
          <RecentActivity activities={data.recent} />
        </section>
      </div>
    </>
  )
}
