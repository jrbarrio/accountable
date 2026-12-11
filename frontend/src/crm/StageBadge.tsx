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

const STATUS_COLORS: Record<Status, { background: string; color: string }> = {
  // Grid is pale or dark with the mode, so its text follows. The brand fills keep theirs.
  lead: { background: 'var(--grid)', color: 'var(--ink)' },
  qualified: { background: 'var(--marigold)', color: 'var(--midnight)' },
  customer: { background: 'var(--sea)', color: 'var(--midnight)' },
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className="badge" style={STATUS_COLORS[status]}>
      {statusName(status)}
    </span>
  )
}

export const LateBadge = () => <span className="badge alert">Late</span>
