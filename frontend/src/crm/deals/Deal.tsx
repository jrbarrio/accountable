import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'

import { formatDate, money } from '../../shared/format'
import { ActivityForm } from '../activities/ActivityForm'
import { Timeline } from '../activities/Timeline'
import { useDeal } from '../api'
import { DeleteRecord } from '../DeleteRecord'
import { authorship, Details, RecordHeader, recordStyles, RecordState, Section } from '../Record'
import { LateBadge, StageBadge } from '../StageBadge'
import { isOpen } from '../stages'
import { contactLabel } from './dealFields'
import { DealForm } from './DealForm'

export function Deal() {
  const id = Number(useParams().id)
  const { data, error } = useDeal(id)
  const navigate = useNavigate()
  const toLog = useLocation().hash === '#log'
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const close = () => setDialog(null)

  if (!data || error?.status === 404) return <RecordState id={id} what="deal" error={error} />

  const organization = <Link to={`/organizations/${data.organization_id}`}>{data.organization_name}</Link>

  return (
    <>
      <RecordHeader
        title={data.name}
        badge={
          <>
            <StageBadge stage={data.stage} />
            {data.is_late && <LateBadge />}
          </>
        }
        subtitle={organization}
        onEdit={() => setDialog('edit')}
        onDelete={() => setDialog('delete')}
      />
      <div className={recordStyles.columns}>
        <Section title="Details">
          <Details
            items={[
              ['Value', <span className="num">{money(data.value)}</span>],
              ['Probability', <span className="num">{data.probability}%</span>],
              ['Expected revenue', <span className="num">{money(data.expected_revenue)}</span>],
              [
                isOpen(data.stage) ? 'Expected close' : 'Closed',
                <time className="num" dateTime={data.close_date}>
                  {formatDate(data.close_date)}
                </time>,
              ],
              ['Organization', organization],
              ['Main contact', <Link to={`/contacts/${data.contact_id}`}>{contactLabel(data)}</Link>],
              ...authorship(data),
            ]}
          />
        </Section>
        <div className={recordStyles.stack}>
          <Section title="Log activity">
            <ActivityForm parent={{ deal_id: id }} focus={toLog} />
          </Section>
          <Section title="Timeline">
            <Timeline activities={data.activities} />
          </Section>
        </div>
      </div>

      {dialog === 'edit' && <DealForm deal={data} onClose={close} />}
      {dialog === 'delete' && (
        <DeleteRecord kind="deals" id={id} name={data.name} onClose={close} onDeleted={() => navigate('/deals')} />
      )}
    </>
  )
}
