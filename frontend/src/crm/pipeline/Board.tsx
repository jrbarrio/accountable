import { DragDropContext, type DropResult } from '@hello-pangea/dnd'
import { useMemo } from 'react'

import { STAGES } from '../stages'
import type { Deal, Stage } from '../types'
import { toColumns, type Move } from './boardState'
import { Column } from './Column'
import styles from './Pipeline.module.css'

type Props = { deals: Deal[]; onMove: (move: Move) => void; onAdd: (stage: Stage) => void }

export function Board({ deals, onMove, onAdd }: Props) {
  const columns = useMemo(() => toColumns(deals), [deals])

  const drop = ({ draggableId, source, destination }: DropResult) => {
    if (!destination) return
    if (destination.droppableId === source.droppableId && destination.index === source.index) return
    onMove({
      id: Number(draggableId),
      stage: destination.droppableId as Stage,
      position: destination.index,
    })
  }

  return (
    <DragDropContext onDragEnd={drop}>
      <div className={styles.board}>
        {STAGES.map((stage) => (
          <Column key={stage.id} stage={stage.id} deals={columns[stage.id]} onAdd={onAdd} />
        ))}
      </div>
    </DragDropContext>
  )
}
