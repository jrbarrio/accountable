import type { Stage, Status } from './types'

export const STAGES: readonly {
  id: Stage
  name: string
  color: string
  /** Text color on top of `color` */
  ink: string
  probability: number
}[] = [
  { id: 'new', name: 'New', color: 'var(--sea)', ink: 'var(--midnight)', probability: 10 },
  { id: 'qualified', name: 'Qualified', color: 'var(--marigold)', ink: 'var(--midnight)', probability: 25 },
  { id: 'proposal', name: 'Proposal', color: 'var(--coral)', ink: 'var(--midnight)', probability: 50 },
  { id: 'negotiation', name: 'Negotiation', color: 'var(--cerulean)', ink: 'var(--white)', probability: 75 },
  { id: 'won', name: 'Won', color: 'var(--ink)', ink: 'var(--on-ink)', probability: 100 },
  { id: 'lost', name: 'Lost', color: 'var(--grey)', ink: 'var(--midnight)', probability: 0 },
]

export const STATUSES: readonly { id: Status; name: string }[] = [
  { id: 'lead', name: 'Lead' },
  { id: 'qualified', name: 'Qualified' },
  { id: 'customer', name: 'Customer' },
]

export const stageInfo = (stage: Stage) => STAGES.find((s) => s.id === stage)!
export const statusName = (status: Status) => STATUSES.find((s) => s.id === status)!.name

/** For sorting: pipeline order, not alphabetical */
export const stageRank = (stage: Stage) => STAGES.findIndex((s) => s.id === stage)
export const statusRank = (status: Status) => STATUSES.findIndex((s) => s.id === status)

export const isOpen = (stage: Stage) => stage !== 'won' && stage !== 'lost'
