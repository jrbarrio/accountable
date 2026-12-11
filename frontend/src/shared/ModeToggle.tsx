import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'

/** index.html reads the same key */
const SAVED_AS = 'accountable-mode'

/** Switches between light and dark mode, and remembers the choice in this browser. */
export function ModeToggle({ className }: { className?: string }) {
  // index.html has already put the saved mode on the page
  const [dark, setDark] = useState(() => document.documentElement.dataset.mode === 'dark')
  const Icon = dark ? Sun : Moon

  const switchMode = () => {
    const mode = dark ? 'light' : 'dark'
    document.documentElement.dataset.mode = mode
    try {
      localStorage.setItem(SAVED_AS, mode)
    } catch {
      // Storage is blocked, so the choice lasts until a reload
    }
    setDark(!dark)
  }

  return (
    <button
      type="button"
      className={className ? `icon-button ${className}` : 'icon-button'}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={switchMode}
    >
      <Icon size={18} aria-hidden />
    </button>
  )
}
