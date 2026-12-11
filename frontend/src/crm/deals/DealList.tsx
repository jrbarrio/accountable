import { Link } from 'react-router'

import { formatDate, money } from '../../shared/format'
import { recordStyles } from '../Record'
import { LateBadge, StageBadge } from '../StageBadge'
import { isOpen } from '../stages'
import type { Deal } from '../types'

/** The deals on a record page */
export function DealList({ deals, showOrganization }: { deals: Deal[]; showOrganization?: boolean }) {
  if (deals.length === 0) return <p className="muted">No deals yet.</p>
  return (
    <ul className={recordStyles.list}>
      {deals.map((deal) => (
        <li key={deal.id}>
          <div>
            <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
            {showOrganization && <p className="muted">{deal.organization_name}</p>}
            <p className="muted">
              <span className="num">{money(deal.value)}</span>, {isOpen(deal.stage) ? 'closes' : 'closed'}{' '}
              <time className="num" dateTime={deal.close_date}>
                {formatDate(deal.close_date)}
              </time>
            </p>
          </div>
          {deal.is_late ? <LateBadge /> : <span />}
          <StageBadge stage={deal.stage} />
        </li>
      ))}
    </ul>
  )
}
