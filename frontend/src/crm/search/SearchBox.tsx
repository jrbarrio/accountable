import { Autocomplete } from '@base-ui/react/autocomplete'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import styles from './SearchBox.module.css'
import { useSearch, type Result, type ResultGroup } from './useSearch'

const LABEL = 'Search organizations, contacts and deals'
const NONE: ResultGroup[] = []

/** What the list says when it has no results to show */
function notice(typed: string, found: ResultGroup[] | undefined, failed: boolean) {
  if (found) return found.length === 0 ? `No matches for “${typed}”.` : null
  return failed ? "Couldn't search. Check your connection, then try again." : 'Searching…'
}

function KindResults({ group, onChoose }: { group: ResultGroup; onChoose: (result: Result) => void }) {
  return (
    <Autocomplete.Group items={group.items}>
      <Autocomplete.GroupLabel className={styles.label}>{group.label}</Autocomplete.GroupLabel>
      <Autocomplete.Collection>
        {(result: Result) => (
          // Enter clicks the highlighted item, so this covers the keyboard too
          <Autocomplete.Item key={result.path} value={result} className={styles.item} onClick={() => onChoose(result)}>
            <span>{result.name}</span>
            {result.detail && <span className={styles.quiet}>{result.detail}</span>}
          </Autocomplete.Item>
        )}
      </Autocomplete.Collection>
      {group.more > 0 && <p className={`${styles.more} ${styles.quiet}`}>{group.more} more</p>}
    </Autocomplete.Group>
  )
}

/** Finds any organization, contact or deal by part of its name, and opens its page. */
export function SearchBox() {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const typed = text.trim()
  const { data, isError } = useSearch(typed)
  const message = notice(typed, data, isError)

  const choose = (result: Result) => {
    setText('')
    setOpen(false)
    navigate(result.path)
  }

  return (
    <Autocomplete.Root
      items={data ?? NONE}
      value={text}
      onValueChange={(next, details) => {
        // A chosen result clears the box, so its name isn't put there
        if (details.reason !== 'item-press') setText(next)
      }}
      open={open && typed !== ''}
      onOpenChange={setOpen}
      openOnInputClick
      itemToStringValue={(result: Result) => result.name}
      // The backend has done the matching, and the first result is always ready for Enter
      mode="none"
      autoHighlight="always"
    >
      <div className={styles.box}>
        <Search size={16} aria-hidden />
        <Autocomplete.Input aria-label={LABEL} placeholder="Search" maxLength={200} />
      </div>
      <Autocomplete.Portal>
        <Autocomplete.Positioner className={styles.positioner} sideOffset={4} align="end">
          <Autocomplete.Popup className={styles.popup}>
            <Autocomplete.Status>
              {message && <p className={`${styles.notice} ${styles.quiet}`}>{message}</p>}
            </Autocomplete.Status>
            <Autocomplete.List>
              {(group: ResultGroup) => <KindResults key={group.label} group={group} onChoose={choose} />}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}
