import { useEffect, useRef } from 'react'

import { Composer } from './Composer'
import { ConfirmCard } from './ConfirmCard'
import styles from './Copilot.module.css'
import { ToolLine } from './ToolLine'
import type { Entry } from './types'
import { useCopilot } from './useCopilot'

const EXAMPLES = ['Which deals are closing this month?', 'Which follow-ups are overdue?']

function EmptyPanel({ onAsk }: { onAsk: (text: string) => void }) {
  return (
    <div className={styles.empty}>
      <p>
        Ask about your organizations, contacts, deals and follow-ups, or ask for a change. You confirm every change
        before it happens.
      </p>
      <ul className={styles.examples}>
        {EXAMPLES.map((example) => (
          <li key={example}>
            <button type="button" className="button secondary" onClick={() => onAsk(example)}>
              {example}
            </button>
          </li>
        ))}
      </ul>
      <p className="muted">Your questions and the records the Copilot looks up are sent to OpenRouter.</p>
    </div>
  )
}

function Line({ entry }: { entry: Entry }) {
  const { retry, confirm, cancel, working } = useCopilot()
  switch (entry.kind) {
    case 'user':
      return <p className={styles.user}>{entry.text}</p>
    case 'answer':
      return <p className={styles.answer}>{entry.text}</p>
    case 'tool':
      return <ToolLine name={entry.name} arguments={entry.arguments} status={entry.status} />
    case 'error':
      return (
        <div role="alert" className={styles.problem}>
          <p>{entry.message}</p>
          {entry.retry && !working && (
            <button type="button" className="link-button" onClick={retry}>
              Try again
            </button>
          )}
        </div>
      )
    case 'card':
      return (
        <ConfirmCard
          lines={entry.lines}
          state={entry.state}
          results={entry.results}
          onConfirm={() => void confirm(entry.id)}
          onCancel={() => cancel(entry.id)}
        />
      )
  }
}

/** Keeps the newest line in view, unless the person has scrolled up to read */
function useStayAtTheEnd(entries: Entry[], working: boolean) {
  const list = useRef<HTMLDivElement>(null)
  const atTheEnd = useRef(true)
  const onScroll = () => {
    const element = list.current
    if (element) atTheEnd.current = element.scrollHeight - element.scrollTop - element.clientHeight < 40
  }
  useEffect(() => {
    const element = list.current
    if (element && atTheEnd.current) element.scrollTop = element.scrollHeight
  }, [entries, working])
  return { list, onScroll }
}

/** The panel beside the page: the conversation, and where to type */
export function CopilotPanel() {
  const { entries, working, send, stop, startAgain, close } = useCopilot()
  const { list, onScroll } = useStayAtTheEnd(entries, working)
  return (
    <aside className={`panel ${styles.panel}`} aria-label="Copilot">
      <header className={styles.header}>
        <h2>Copilot</h2>
        <button type="button" className="link-button" onClick={startAgain}>
          New
        </button>
        <button type="button" className="link-button" onClick={close}>
          Close
        </button>
      </header>
      <div ref={list} onScroll={onScroll} className={styles.conversation} role="log" aria-label="Conversation">
        {entries.length === 0 ? (
          <EmptyPanel onAsk={send} />
        ) : (
          entries.map((entry) => <Line key={entry.id} entry={entry} />)
        )}
        {working && <p className="muted">Working…</p>}
      </div>
      <Composer working={working} onSend={send} onStop={stop} />
    </aside>
  )
}
