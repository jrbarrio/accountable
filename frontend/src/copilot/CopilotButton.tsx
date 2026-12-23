import { Sparkles } from 'lucide-react'

import styles from './Copilot.module.css'
import { useCopilot } from './useCopilot'

/** In the top bar: opens the Copilot's panel, or closes it */
export function CopilotButton() {
  const { open, toggle, button } = useCopilot()
  return (
    <button
      ref={button}
      type="button"
      className={styles.opener}
      aria-expanded={open}
      aria-label={open ? 'Hide Copilot' : 'Open Copilot'}
      onClick={toggle}
    >
      <Sparkles size={16} aria-hidden />
      Copilot
    </button>
  )
}
