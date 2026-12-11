import { useCallback, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { DataTable, type Column } from '../../shared/DataTable'
import { useContacts } from '../api'
import { DeleteRecord } from '../DeleteRecord'
import { StatusBadge } from '../StageBadge'
import { statusName, statusRank, STATUSES } from '../stages'
import type { Contact } from '../types'
import { ContactForm } from './ContactForm'
import styles from './Contacts.module.css'

const COLUMNS: Column<Contact>[] = [
  {
    id: 'name',
    header: 'Name',
    value: (c) => c.name,
    cell: (c) => <Link to={`/contacts/${c.id}`}>{c.name}</Link>,
  },
  {
    id: 'organization',
    header: 'Organization',
    value: (c) => c.organization_name,
    cell: (c) => <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link>,
  },
  { id: 'job_title', header: 'Job title', value: (c) => c.job_title },
  { id: 'email', header: 'Email', value: (c) => c.email },
  { id: 'phone', header: 'Phone', value: (c) => c.phone, cell: (c) => <span className="num">{c.phone}</span> },
  {
    id: 'status',
    header: 'Status',
    value: (c) => statusRank(c.status),
    cell: (c) => <StatusBadge status={c.status} />,
    text: (c) => statusName(c.status),
  },
]

export function Contacts() {
  const contacts = useContacts()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const where = useCallback((c: Contact) => !status || c.status === status, [status])
  const [editing, setEditing] = useState<Contact | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Contact | null>(null)

  const choose = (next: string) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current)
        if (next) updated.set('status', next)
        else updated.delete('status')
        return updated
      },
      { replace: true },
    )

  return (
    <>
      <h1>Contacts</h1>
      <DataTable
        noun={['contact', 'contacts']}
        rows={contacts.data}
        failed={contacts.isError}
        columns={COLUMNS}
        defaultSort="name"
        where={where}
        filters={
          <div className={styles.filter} role="group" aria-label="Filter by status">
            {[{ id: '', name: 'All' }, ...STATUSES].map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={status === option.id}
                onClick={() => choose(option.id)}
              >
                {option.name}
              </button>
            ))}
          </div>
        }
        rowName={(c) => c.name}
        rowLink={(c) => `/contacts/${c.id}`}
        onAdd={() => setEditing('new')}
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      {editing && <ContactForm contact={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteRecord kind="contacts" id={deleting.id} name={deleting.name} onClose={() => setDeleting(null)} />
      )}
    </>
  )
}
