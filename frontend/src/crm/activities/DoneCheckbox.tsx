import { useState } from 'react'

import { api } from '../../shared/client'
import { showError } from '../../shared/toasts'
import { useSave } from '../api'
import type { Activity } from '../types'

/** Marks a follow-up done, or not done again. */
export function DoneCheckbox({ activity }: { activity: Activity }) {
  const save = useSave((done: boolean) => api(`/activities/${activity.id}/done`, 'PUT', { done }))
  // What was just clicked, shown at once and until the saved value is back
  const [clicked, setClicked] = useState<boolean | null>(null)
  return (
    <input
      type="checkbox"
      aria-label={`Done: ${activity.description}`}
      checked={clicked ?? activity.done}
      onChange={(event) => {
        setClicked(event.target.checked)
        save.mutate(event.target.checked, {
          onError: (error) => showError(error.message),
          onSettled: () => setClicked(null),
        })
      }}
    />
  )
}
