import { ArrowRightLeft, Mail, Phone, StickyNote } from 'lucide-react'

import type { Activity } from '../types'

export const ACTIVITY_TYPES = {
  call: { name: 'Call', icon: Phone },
  note: { name: 'Note', icon: StickyNote },
  email: { name: 'Email', icon: Mail },
  stage: { name: 'Stage', icon: ArrowRightLeft },
} as const

/** The contact or deal an activity is about */
export const activityRecord = (activity: Activity) =>
  activity.deal_id !== null
    ? { path: `/deals/${activity.deal_id}`, name: activity.deal_name }
    : { path: `/contacts/${activity.contact_id}`, name: activity.contact_name }
