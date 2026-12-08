import { stageInfo, statusName } from './stages'
import type { Stage, Status } from './types'

export function StageBadge({ stage }: { stage: Stage }) {
  const { name, color, ink } = stageInfo(stage)
  return (
    <span className="badge" style={{ background: color, color: ink }}>
      {name}
    </span>
  )
}

const STATUS_COLORS: Record<Status, string> = {
  lead: 'var(--grid)',
  qualified: 'var(--marigold)',
  customer: 'var(--sea)',
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className="badge" style={{ background: STATUS_COLORS[status] }}>
      {statusName(status)}
    </span>
  )
}

export const LateBadge = () => <span className="badge alert">Late</span>
