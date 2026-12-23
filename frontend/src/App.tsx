import { NavLink, Route, Routes, useLocation } from 'react-router'

import styles from './App.module.css'
import { Contact } from './crm/contacts/Contact'
import { Contacts } from './crm/contacts/Contacts'
import { Dashboard } from './crm/dashboard/Dashboard'
import { Deal } from './crm/deals/Deal'
import { Deals } from './crm/deals/Deals'
import { Organization } from './crm/organizations/Organization'
import { Organizations } from './crm/organizations/Organizations'
import { CopilotButton } from './copilot/CopilotButton'
import { CopilotPanel } from './copilot/CopilotPanel'
import { CopilotProvider, useCopilot } from './copilot/useCopilot'
import { Pipeline } from './crm/pipeline/Pipeline'
import { SearchBox } from './crm/search/SearchBox'
import { NotFound } from './shared/NotFound'
import { useSession } from './shared/session'
import { SignIn } from './shared/SignIn'
import { UserMenu } from './shared/UserMenu'

const SECTIONS = [
  ['/', 'Dashboard'],
  ['/organizations', 'Organizations'],
  ['/contacts', 'Contacts'],
  ['/deals', 'Deals'],
  ['/pipeline', 'Pipeline'],
]

/** The page and, when it is open, the Copilot's panel beside it */
function Body() {
  const { pathname } = useLocation()
  const { open } = useCopilot()
  return (
    <div className={styles.body}>
      {/* Keyed by address, so one record's open dialogs never carry over to the next */}
      <main className={styles.main} key={pathname}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/organizations" element={<Organizations />} />
          <Route path="/organizations/:id" element={<Organization />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/contacts/:id" element={<Contact />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/deals/:id" element={<Deal />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {open && <CopilotPanel />}
    </div>
  )
}

export default function App() {
  const { status, ended } = useSession()

  if (status === 'loading') return <p className={`muted ${styles.notice}`}>Loading…</p>
  if (status === 'unreachable') {
    return (
      <p role="alert" className={styles.notice}>
        Couldn't reach Accountable. Check your connection, then reload.
      </p>
    )
  }
  // The address stays, so signing in lands on the page that was asked for
  if (status === 'signed-out') return <SignIn ended={ended} />

  return (
    <CopilotProvider>
      <header className={styles.top}>
        <span className={styles.name}>Accountable</span>
        <nav aria-label="Sections">
          {SECTIONS.map(([path, name]) => (
            <NavLink key={path} to={path} end={path === '/'}>
              {name}
            </NavLink>
          ))}
        </nav>
        <div className={styles.tools}>
          <SearchBox />
          <CopilotButton />
          <UserMenu />
        </div>
      </header>
      <Body />
    </CopilotProvider>
  )
}
