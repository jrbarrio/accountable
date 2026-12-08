import { Draggable } from '@hello-pangea/dnd'
import { memo } from 'react'
import { Link } from 'react-router'

import { formatDay, money } from '../../shared/format'
import { LateBadge } from '../StageBadge'
import { isOpen, stageInfo } from '../stages'
import type { Deal } from '../types'
import styles from './Pipeline.module.css'

export const DealCard = memo(function DealCard({ deal, index }: { deal: Deal; index: number }) {
  return (
    <Draggable draggableId={String(deal.id)} index={index}>
      {(provided, snapshot) => (
        <article
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={[styles.card, deal.is_late && styles.late, snapshot.isDragging && styles.lifted]
            .filter(Boolean)
            .join(' ')}
        >
          <p className={`num ${styles.value}`}>{money(deal.value)}</p>
          <h3>
            <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
          </h3>
          <p className="muted">{deal.organization_name}</p>
          <div className={styles.meter}>
            <span className={styles.track}>
              <span style={{ width: `${deal.probability}%`, background: stageInfo(deal.stage).color }} />
            </span>
            <span className="num muted">
              <span className="visually-hidden">Probability </span>
              {deal.probability}%
            </span>
          </div>
          <div className={styles.when}>
            <span className="muted">
              {isOpen(deal.stage) ? 'Closes' : 'Closed'} {formatDay(deal.close_date)}
            </span>
            {deal.is_late && <LateBadge />}
          </div>
        </article>
      )}
    </Draggable>
  )
})
