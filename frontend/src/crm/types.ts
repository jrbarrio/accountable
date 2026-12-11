// The API's shapes, as in backend/app/crm/schemas.py.

export type Stage = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost'
export type Status = 'lead' | 'qualified' | 'customer'
export type LoggedType = 'note' | 'call' | 'email'
export type Kind = 'organizations' | 'contacts' | 'deals'

/** The email addresses of who added something and who last changed it. Null for the sample data. */
export type Authored = { added_by: string | null; changed_by: string | null }

/** The longest text the API takes */
export const SHORT_TEXT = 200
export const LONG_TEXT = 5000
/** The largest deal value it takes */
export const MAX_VALUE = 1_000_000_000_000

export type OrganizationInput = {
  name: string
  website: string
  industry: string
  notes: string
}

export type Organization = OrganizationInput & Authored & { id: number }

export type OrganizationRow = Organization & {
  contact_count: number
  open_deals: number
  open_value: number
}

export type OrganizationDetail = Organization & {
  contacts: Contact[]
  deals: Deal[]
  delete_refusal: string | null
}

export type ContactInput = {
  organization_id: number
  name: string
  status: Status
  email: string
  phone: string
  job_title: string
}

export type Contact = ContactInput & Authored & { id: number; organization_name: string }

export type ContactDetail = Contact & {
  deals: Deal[]
  activities: Activity[]
  delete_refusal: string | null
}

export type DealInput = {
  name: string
  organization_id: number
  contact_id: number
  stage: Stage
  value: number
  probability: number
  close_date: string
}

export type Deal = DealInput &
  Authored & {
    id: number
    organization_name: string
    contact_name: string
    /** Where the contact works now, which may differ on a Won or Lost deal */
    contact_organization_id: number
    contact_organization_name: string
    expected_revenue: number
    previous_close_date: string | null
    is_late: boolean
    position: number
  }

export type DealDetail = Deal & { activities: Activity[]; delete_refusal: string | null }

export type ActivityInput = {
  type: LoggedType
  description: string
  happened_at: string
  follow_up_date: string | null
}

export type Activity = Authored & {
  id: number
  contact_id: number | null
  contact_name: string | null
  deal_id: number | null
  deal_name: string | null
  type: LoggedType | 'stage'
  description: string
  happened_at: string
  follow_up_date: string | null
  follow_up_status: 'overdue' | 'today' | 'upcoming' | null
  done: boolean
}

export type StageTotal = { stage: Stage; count: number; value: number; expected: number }

export type Dashboard = {
  today: string
  open_value: number
  expected_revenue: number
  won_this_month: number
  won_last_12_months: number
  months: { month: string; value: number; count: number }[]
  stages: StageTotal[]
  funnel: { stage: Stage; value: number }[]
  recent: Activity[]
  follow_ups: Activity[]
}

/** What the search finds of one kind: the first few matches, and how many there are in all */
export type Matches<T> = { total: number; matches: T[] }

export type SearchResults = {
  organizations: Matches<{ id: number; name: string; industry: string }>
  contacts: Matches<{ id: number; name: string; organization_name: string }>
  deals: Matches<{ id: number; name: string; organization_name: string; stage: Stage }>
}
