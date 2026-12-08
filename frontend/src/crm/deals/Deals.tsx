import { useState } from 'react'
import { Link } from 'react-router'

import { DataTable, tableStyles, type Column } from '../../shared/DataTable'
import { formatDate, money } from '../../shared/format'
import { useDeals } from '../api'
import { DeleteRecord } from '../DeleteRecord'
import { LateBadge, StageBadge } from '../StageBadge'
import { stageInfo, stageRank } from '../stages'
import type { Deal } from '../types'
import { DealForm } from './DealForm'

const COLUMNS: Column<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    value: (d) => d.name,
    cell: (d) => <Link to={`/deals/${d.id}`}>{d.name}</Link>,
  },
  {
    id: 'organization',
    header: 'Organization',
    value: (d) => d.organization_name,
    cell: (d) => <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>,
  },
  {
    id: 'contact',
    header: 'Contact',
    value: (d) => d.contact_name,
    cell: (d) => <Link to={`/contacts/${d.contact_id}`}>{d.contact_name}</Link>,
  },
  {
    id: 'stage',
    header: 'Stage',
    value: (d) => stageRank(d.stage),
    cell: (d) => <StageBadge stage={d.stage} />,
    text: (d) => stageInfo(d.stage).name,
  },
  {
    id: 'value',
    header: 'Value',
    value: (d) => d.value,
    cell: (d) => money(d.value),
    text: (d) => `${money(d.value)} ${d.value}`,
    numeric: true,
  },
  {
    id: 'probability',
    header: 'Probability',
    value: (d) => d.probability,
    cell: (d) => `${d.probability}%`,
    text: (d) => `${d.probability}%`,
    numeric: true,
  },
  {
    id: 'close_date',
    header: 'Close date',
    value: (d) => d.close_date,
    cell: (d) => (
      <>
        {d.is_late && <LateBadge />} <span>{formatDate(d.close_date)}</span>
      </>
    ),
    text: (d) => `${formatDate(d.close_date)}${d.is_late ? ' Late' : ''}`,
    numeric: true,
  },
]

export function Deals() {
  const deals = useDeals()
  const [editing, setEditing] = useState<Deal | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Deal | null>(null)

  return (
    <>
      <h1>Deals</h1>
      <DataTable
        noun={['deal', 'deals']}
        rows={deals.data}
        failed={deals.isError}
        columns={COLUMNS}
        defaultSort="close_date"
        rowName={(d) => d.name}
        rowLink={(d) => `/deals/${d.id}`}
        rowClass={(d) => (d.is_late ? tableStyles.alert : undefined)}
        onAdd={() => setEditing('new')}
        onEdit={setEditing}
        onDelete={setDeleting}
      />
      {editing && (
        <DealForm deal={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <DeleteRecord kind="deals" id={deleting.id} name={deleting.name} onClose={() => setDeleting(null)} />
      )}
    </>
  )
}
