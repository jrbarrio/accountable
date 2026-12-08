import { useState } from 'react'
import { Link } from 'react-router'

import { DataTable, type Column } from '../../shared/DataTable'
import { money } from '../../shared/format'
import { useOrganizations } from '../api'
import { DeleteRecord } from '../DeleteRecord'
import type { OrganizationRow } from '../types'
import { OrganizationForm } from './OrganizationForm'

const COLUMNS: Column<OrganizationRow>[] = [
  {
    id: 'name',
    header: 'Name',
    value: (o) => o.name,
    cell: (o) => <Link to={`/organizations/${o.id}`}>{o.name}</Link>,
  },
  { id: 'industry', header: 'Industry', value: (o) => o.industry },
  { id: 'website', header: 'Website', value: (o) => o.website },
  { id: 'contacts', header: 'Contacts', value: (o) => o.contact_count, numeric: true },
  { id: 'open_deals', header: 'Open deals', value: (o) => o.open_deals, numeric: true },
  {
    id: 'open_value',
    header: 'Open value',
    value: (o) => o.open_value,
    cell: (o) => money(o.open_value),
    text: (o) => `${money(o.open_value)} ${o.open_value}`,
    numeric: true,
  },
]

export function Organizations() {
  const organizations = useOrganizations()
  const [editing, setEditing] = useState<OrganizationRow | 'new' | null>(null)
  const [deleting, setDeleting] = useState<OrganizationRow | null>(null)

  return (
    <>
      <h1>Organizations</h1>
      <DataTable
        noun={['organization', 'organizations']}
        rows={organizations.data}
        failed={organizations.isError}
        columns={COLUMNS}
        defaultSort="name"
        rowName={(o) => o.name}
        rowLink={(o) => `/organizations/${o.id}`}
        onAdd={() => setEditing('new')}
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      {editing && (
        <OrganizationForm
          organization={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteRecord
          kind="organizations"
          id={deleting.id}
          name={deleting.name}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}
