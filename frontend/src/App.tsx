import { NavLink, Route, Routes, useLocation } from 'react-router'

import styles from './App.module.css'
import { Contact } from './crm/contacts/Contact'
import { Contacts } from './crm/contacts/Contacts'
import { Dashboard } from './crm/dashboard/Dashboard'
import { Deal } from './crm/deals/Deal'
import { Deals } from './crm/deals/Deals'
import { Organization } from './crm/organizations/Organization'
import { Organizations } from './crm/organizations/Organizations'
import { Pipeline } from './crm/pipeline/Pipeline'
import { ModeToggle } from './shared/ModeToggle'
import { NotFound } from './shared/NotFound'

const SECTIONS = [
  ['/', 'Dashboard'],
  ['/organizations', 'Organizations'],
  ['/contacts', 'Contacts'],
  ['/deals', 'Deals'],
  ['/pipeline', 'Pipeline'],
]

export default function App() {
  const { pathname } = useLocation()
  return (
    <>
      <header className={styles.top}>
        <span className={styles.name}>Accountable</span>
        <nav aria-label="Sections">
          {SECTIONS.map(([path, name]) => (
            <NavLink key={path} to={path} end={path === '/'}>
              {name}
            </NavLink>
          ))}
        </nav>
        <ModeToggle className={styles.mode} />
      </header>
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
    </>
  )
}
