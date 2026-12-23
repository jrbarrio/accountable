import { Check, Loader } from 'lucide-react'
import { useState } from 'react'

import styles from './Copilot.module.css'
import type { ToolStatus } from './types'

const LABELS: Record<string, string> = {
  search: 'Searched',
  list_organizations: 'Looked up organizations',
  get_organization: 'Opened an organization',
  list_contacts: 'Looked up contacts',
  get_contact: 'Opened a contact',
  list_deals: 'Looked up deals',
  get_deal: 'Opened a deal',
  get_dashboard: 'Read the dashboard',
  propose_move_deal: 'Proposed moving a deal',
  propose_add_activity: 'Proposed adding an activity',
  propose_set_follow_up_done: 'Proposed marking a follow-up',
}

const STATUS_WORDS: Record<ToolStatus, string> = {
  running: 'Running',
  done: 'Done',
  failed: 'Failed',
  stopped: 'Stopped',
}

/** The arguments as the model sent them, laid out to read */
function readable(raw: string) {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2)
  } catch {
    return raw
  }
}

function StatusMark({ status }: { status: ToolStatus }) {
  const word = STATUS_WORDS[status]
  if (status === 'running') return <Loader size={16} className={styles.spinner} aria-label={word} role="img" />
  if (status === 'done') return <Check size={16} aria-label={word} role="img" />
  // Words, not only a color
  return <span className={status === 'failed' ? styles.failed : 'muted'}>{word}</span>
}

/** A tool the Copilot used: what it did, which tool, and the arguments it was given when opened */
export function ToolLine({ name, arguments: raw, status }: { name: string; arguments: string; status: ToolStatus }) {
  const [shown, setShown] = useState(false)
  return (
    <div className={styles.tool}>
      <button type="button" className={styles.toolButton} aria-expanded={shown} onClick={() => setShown(!shown)}>
        <StatusMark status={status} />
        <span>{LABELS[name] ?? 'Used a tool'}</span>
        <code className={styles.code}>{name}</code>
      </button>
      {shown && <pre className={styles.arguments}>{readable(raw)}</pre>}
    </div>
  )
}
