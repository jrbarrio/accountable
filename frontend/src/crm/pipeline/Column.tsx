import { Droppable } from '@hello-pangea/dnd'
import { Plus } from 'lucide-react'
import { memo } from 'react'

import { money } from '../../shared/format'
import { StageBadge } from '../StageBadge'
import { stageInfo } from '../stages'
import type { Deal, Stage } from '../types'
import { totals } from './boardState'
import { DealCard } from './DealCard'
import styles from './Pipeline.module.css'

/** Left alone while a card is dragged over the column, so 500 cards stay smooth */
const Cards = memo(function Cards({ deals }: { deals: Deal[] }) {
  return deals.map((deal, index) => <DealCard key={deal.id} deal={deal} index={index} />)
})

type Props = { stage: Stage; deals: Deal[]; onAdd: (stage: Stage) => void }

export function Column({ stage, deals, onAdd }: Props) {
  const { name } = stageInfo(stage)
  const { count, value, expected } = totals(stage, deals)
  return (
    <section className={styles.column} aria-label={name}>
      <header>
        <h2>
          <StageBadge stage={stage} />
          <span className={`num muted ${styles.count}`}>
            {count}
            <span className="visually-hidden"> {count === 1 ? 'deal' : 'deals'}</span>
          </span>
        </h2>
        <p className={`num ${styles.total}`}>{money(value)}</p>
        <p className="muted">{money(expected)} expected</p>
        <button
          type="button"
          className="link-button"
          aria-label={`Add deal to ${name}`}
          onClick={() => onAdd(stage)}
        >
          <Plus size={16} aria-hidden />
          Add deal
        </button>
      </header>
      <Droppable droppableId={stage}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={snapshot.isDraggingOver ? `${styles.cards} ${styles.over}` : styles.cards}
          >
            <Cards deals={deals} />
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </section>
  )
}
