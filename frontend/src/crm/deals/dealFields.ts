import { addDays } from '../../shared/format'
import { isOpen, stageInfo } from '../stages'
import type { Contact, Deal, Stage } from '../types'

/** What the form's stage-dependent fields are measured against: the saved deal, or the defaults */
export type SavedStage = {
  stage: Stage
  probability: number
  close_date: string
  previous_close_date: string | null
}

/** A new deal starts at New, closing in 30 days, or closed today if added to Won or Lost. */
export function newDealStage(stage: Stage, today: string): SavedStage {
  const inAMonth = addDays(today, 30)
  return {
    stage,
    probability: stageInfo(stage).probability,
    close_date: isOpen(stage) ? inAMonth : today,
    previous_close_date: isOpen(stage) ? null : inAMonth,
  }
}

/** The probability and close date to show when the stage is changed, following the backend's rules. */
export function fieldsForStage(
  next: Stage,
  current: { stage: Stage; close_date: string },
  saved: SavedStage,
  today: string,
) {
  const stayedOpen = isOpen(current.stage) && isOpen(next)
  if (next === saved.stage) {
    return {
      probability: saved.probability,
      close_date: stayedOpen ? current.close_date : saved.close_date,
    }
  }
  const probability = stageInfo(next).probability
  if (!isOpen(next)) return { probability, close_date: today }
  const expected = isOpen(saved.stage) ? saved.close_date : (saved.previous_close_date ?? saved.close_date)
  return { probability, close_date: stayedOpen ? current.close_date : expected }
}

/** The organization's people, plus a Won or Lost deal's contact who has since moved elsewhere. */
export function contactOptions(contacts: Contact[], organizationId: number | null, deal?: Deal) {
  const options = contacts
    .filter((contact) => contact.organization_id === organizationId)
    .map((contact) => ({ id: contact.id, label: contact.name }))
  const moved =
    deal &&
    !isOpen(deal.stage) &&
    organizationId === deal.organization_id &&
    deal.contact_organization_id !== deal.organization_id
  return moved ? [...options, { id: deal.contact_id, label: contactLabel(deal) }] : options
}

export const contactLabel = (deal: Deal) =>
  deal.contact_organization_id === deal.organization_id
    ? deal.contact_name
    : `${deal.contact_name} (now at ${deal.contact_organization_name})`
