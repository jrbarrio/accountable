import { Draggable } from '@hello-pangea/dnd'
import { memo, useRef, type MouseEvent } from 'react'
import { Link } from 'react-router'

import { formatDay, money } from '../../shared/format'
import { LateBadge } from '../StageBadge'
import { isOpen, stageInfo } from '../stages'
import type { Deal } from '../types'
import styles from './Pipeline.module.css'

export const DealCard = memo(function DealCard({ deal, index }: { deal: Deal; index: number }) {
  const pressed = useRef({ x: 0, y: 0 })
  const press = (event: MouseEvent) => {
    pressed.current = { x: event.clientX, y: event.clientY }
  }
  const stayIfDragged = (event: MouseEvent) => {
    // A press that moved was a drag, 5px being where the drag library draws the line. It cancels
    // the click that ends a drag itself, except after Escape.
    const moved = Math.hypot(event.clientX - pressed.current.x, event.clientY - pressed.current.y)
    if (moved >= 5) event.preventDefault()
  }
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
            {/* Stretched over the whole card, so a click anywhere on it follows this link */}
            <Link to={`/deals/${deal.id}`} className={styles.stretched} onMouseDown={press} onClick={stayIfDragged}>
              {deal.name}
            </Link>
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
              {isOpen(deal.stage) ? 'Closes' : 'Closed'}{' '}
              <time className="num" dateTime={deal.close_date}>
                {formatDay(deal.close_date)}
              </time>
            </span>
            {deal.is_late && <LateBadge />}
          </div>
        </article>
      )}
    </Draggable>
  )
})
