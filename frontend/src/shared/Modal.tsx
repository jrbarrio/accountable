import { Dialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

import styles from './Modal.module.css'

type Props = {
  title: string
  onClose: () => void
  children: ReactNode
}

/** A dialog that is open for as long as it is on the page. One may be nested inside another. */
export function Modal({ title, onClose, children }: Props) {
  return (
    // An outside click would throw away a half-filled form, so it doesn't close the dialog.
    <Dialog.Root open disablePointerDismissal onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.backdrop} />
        <Dialog.Popup className={styles.popup}>
          <header className={styles.header}>
            <Dialog.Title render={<h2 />}>{title}</Dialog.Title>
            <Dialog.Close className="icon-button" aria-label="Close">
              <X size={18} />
            </Dialog.Close>
          </header>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
