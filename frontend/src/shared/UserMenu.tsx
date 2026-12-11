import { Menu } from '@base-ui/react/menu'
import { Check } from 'lucide-react'
import { useId, useState } from 'react'

import { initials, personName } from './people'
import { useSession } from './session'
import { chooseTheme, chosenTheme, THEMES, type Theme } from './theme'
import styles from './UserMenu.module.css'

/** A button with the person's initials, opening their name, the theme and signing out. */
export function UserMenu() {
  const { email, signOut } = useSession()
  const [theme, setTheme] = useState(chosenTheme)
  const personId = useId()

  const choose = (next: Theme) => {
    chooseTheme(next)
    setTheme(next)
  }

  return (
    <Menu.Root>
      <Menu.Trigger className={styles.button} aria-label="Your menu">
        {initials(email)}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className={styles.positioner} sideOffset={4} align="end">
          {/* Described by the person, whose name is not one of the things to choose */}
          <Menu.Popup className={styles.popup} aria-describedby={personId}>
            <div id={personId} className={styles.person}>
              <p className={styles.name}>{personName(email)}</p>
              <p className="muted">{email}</p>
            </div>
            <Menu.RadioGroup value={theme} onValueChange={choose}>
              <Menu.GroupLabel className={styles.heading}>Theme</Menu.GroupLabel>
              {THEMES.map(({ id, name }) => (
                <Menu.RadioItem key={id} value={id} className={styles.item}>
                  {name}
                  <Menu.RadioItemIndicator>
                    <Check size={16} aria-hidden />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
            <Menu.Item className={`${styles.item} ${styles.signOut}`} onClick={() => void signOut()}>
              Sign out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
