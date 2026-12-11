import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'

import { ActivityForm } from '../activities/ActivityForm'
import { Timeline } from '../activities/Timeline'
import { useContact } from '../api'
import { DealList } from '../deals/DealList'
import { DeleteRecord } from '../DeleteRecord'
import { authorship, Details, RecordHeader, recordStyles, RecordState, Section } from '../Record'
import { StatusBadge } from '../StageBadge'
import { ContactForm } from './ContactForm'

export function Contact() {
  const id = Number(useParams().id)
  const { data, error } = useContact(id)
  const navigate = useNavigate()
  const toLog = useLocation().hash === '#log'
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const close = () => setDialog(null)

  if (!data || error?.status === 404) return <RecordState id={id} what="contact" error={error} />

  const organization = <Link to={`/organizations/${data.organization_id}`}>{data.organization_name}</Link>

  return (
    <>
      <RecordHeader
        title={data.name}
        badge={<StatusBadge status={data.status} />}
        subtitle={
          data.job_title ? (
            <>
              {data.job_title} at {organization}
            </>
          ) : (
            organization
          )
        }
        onEdit={() => setDialog('edit')}
        onDelete={() => setDialog('delete')}
      />
      <div className={recordStyles.columns}>
        <div className={recordStyles.stack}>
          <Section title="Details">
            <Details
              items={[
                ['Email', data.email && <a href={`mailto:${data.email}`}>{data.email}</a>],
                ['Phone', data.phone && <span className="num">{data.phone}</span>],
                ['Job title', data.job_title],
                ['Organization', organization],
                ...authorship(data),
              ]}
            />
          </Section>
          <Section title="Deals">
            <DealList deals={data.deals} showOrganization />
          </Section>
        </div>
        <div className={recordStyles.stack}>
          <Section title="Log activity">
            <ActivityForm parent={{ contact_id: id }} focus={toLog} />
          </Section>
          <Section title="Timeline">
            <Timeline activities={data.activities} showDeal />
          </Section>
        </div>
      </div>

      {dialog === 'edit' && <ContactForm contact={data} onClose={close} />}
      {dialog === 'delete' && (
        <DeleteRecord
          kind="contacts"
          id={id}
          name={data.name}
          onClose={close}
          onDeleted={() => navigate('/contacts')}
        />
      )}
    </>
  )
}
