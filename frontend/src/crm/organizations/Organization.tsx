import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useOrganization } from '../api'
import { ContactForm } from '../contacts/ContactForm'
import { DealForm } from '../deals/DealForm'
import { DealList } from '../deals/DealList'
import { DeleteRecord } from '../DeleteRecord'
import { authorship, Details, RecordHeader, recordStyles, RecordState, Section } from '../Record'
import { StatusBadge } from '../StageBadge'
import { OrganizationForm } from './OrganizationForm'

const asLink = (website: string) => (/^https?:\/\//i.test(website) ? website : `https://${website}`)

export function Organization() {
  const id = Number(useParams().id)
  const { data, error } = useOrganization(id)
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<'edit' | 'delete' | 'contact' | 'deal' | null>(null)
  const close = () => setDialog(null)

  if (!data || error?.status === 404) return <RecordState id={id} what="organization" error={error} />

  return (
    <>
      <RecordHeader
        title={data.name}
        subtitle={data.industry}
        onEdit={() => setDialog('edit')}
        onDelete={() => setDialog('delete')}
      />
      <div className={recordStyles.columns}>
        <Section title="Details">
          <Details
            items={[
              [
                'Website',
                data.website && (
                  <a href={asLink(data.website)} target="_blank" rel="noreferrer">
                    {data.website}
                  </a>
                ),
              ],
              ['Industry', data.industry],
              ['Notes', data.notes],
              ...authorship(data),
            ]}
          />
        </Section>
        <div className={recordStyles.stack}>
          <Section
            title="Contacts"
            action={
              <button type="button" className="link-button" onClick={() => setDialog('contact')}>
                <Plus size={16} aria-hidden />
                Add contact
              </button>
            }
          >
            {data.contacts.length === 0 && <p className="muted">No contacts yet.</p>}
            <ul className={recordStyles.list}>
              {data.contacts.map((contact) => (
                <li key={contact.id}>
                  <div>
                    <Link to={`/contacts/${contact.id}`}>{contact.name}</Link>
                    <p className="muted">{contact.job_title}</p>
                  </div>
                  <span />
                  <StatusBadge status={contact.status} />
                </li>
              ))}
            </ul>
          </Section>
          <Section
            title="Deals"
            action={
              <button type="button" className="link-button" onClick={() => setDialog('deal')}>
                <Plus size={16} aria-hidden />
                Add deal
              </button>
            }
          >
            <DealList deals={data.deals} />
          </Section>
        </div>
      </div>

      {dialog === 'edit' && <OrganizationForm organization={data} onClose={close} />}
      {dialog === 'contact' && <ContactForm initial={{ organization_id: id }} onClose={close} />}
      {dialog === 'deal' && <DealForm initial={{ organization_id: id }} onClose={close} />}
      {dialog === 'delete' && (
        <DeleteRecord
          kind="organizations"
          id={id}
          name={data.name}
          onClose={close}
          onDeleted={() => navigate('/organizations')}
        />
      )}
    </>
  )
}
