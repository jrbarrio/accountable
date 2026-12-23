import { useState, type KeyboardEvent } from 'react'

import styles from './Copilot.module.css'
import { MOST_CHARACTERS } from './types'

type Props = { working: boolean; onSend: (text: string) => void; onStop: () => void }

/** Where the person types. Enter sends, and Shift+Enter starts a new line. */
export function Composer({ working, onSend, onStop }: Props) {
  const [text, setText] = useState('')
  const trimmed = text.trim()
  const tooLong = text.length > MOST_CHARACTERS
  const canSend = !working && trimmed !== '' && !tooLong

  const send = () => {
    if (!canSend) return
    onSend(trimmed)
    setText('')
  }
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    send()
  }

  return (
    <div className={styles.composer}>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        aria-label="Message the Copilot"
        placeholder="Ask a question or give an instruction"
        aria-invalid={tooLong}
        rows={1}
        className={styles.input}
      />
      <div className={styles.composerFoot}>
        {tooLong && <p className={styles.failed}>A message can be up to 2,000 characters.</p>}
        {working ? (
          <button type="button" className="button secondary" onClick={onStop}>
            Stop
          </button>
        ) : (
          <button type="button" className="button" disabled={!canSend} onClick={send}>
            Send
          </button>
        )}
      </div>
    </div>
  )
}
