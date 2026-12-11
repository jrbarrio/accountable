import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'

import { api } from '../../shared/client'
import { atMost, Field, Form, FormActions, formStyles, yearError } from '../../shared/Form'
import { money, today } from '../../shared/format'
import { Modal } from '../../shared/Modal'
import { Picker } from '../../shared/Picker'
import { Select } from '../../shared/Select'
import { useContacts, useOrganizations, useSave } from '../api'
import { ContactForm } from '../contacts/ContactForm'
import { OrganizationForm } from '../organizations/OrganizationForm'
import { isOpen, STAGES } from '../stages'
import { MAX_VALUE, SHORT_TEXT, type Contact, type Deal, type DealInput, type Organization, type Stage } from '../types'
import { contactOptions, fieldsForStage, newDealStage, type SavedStage } from './dealFields'

type Props = {
  deal?: Deal
  /** Values to start a new deal with */
  initial?: { stage?: Stage; organization_id?: number }
  onClose: () => void
}

type Values = Omit<DealInput, 'organization_id' | 'contact_id'> & {
  organization_id: number | null
  contact_id: number | null
}

type Adding = { kind: 'organization' | 'contact'; name: string }

function startingValues(deal: Deal | undefined, initial: Props['initial'], saved: SavedStage): Values {
  return {
    name: deal?.name ?? '',
    organization_id: deal?.organization_id ?? initial?.organization_id ?? null,
    contact_id: deal?.contact_id ?? null,
    stage: saved.stage,
    value: deal?.value ?? Number.NaN,
    probability: saved.probability,
    close_date: saved.close_date,
  }
}

type AddRelatedProps = {
  adding: Adding | null
  organizationId: number | null
  onClose: () => void
  onOrganization: (organization: Organization) => void
  onContact: (contact: Contact) => void
}

/** The form for a new organization or contact, opened on top of the deal form. */
function AddRelated({ adding, organizationId, onClose, onOrganization, onContact }: AddRelatedProps) {
  if (adding?.kind === 'organization') {
    return <OrganizationForm initialName={adding.name} onClose={onClose} onSaved={onOrganization} />
  }
  if (adding?.kind === 'contact' && organizationId !== null) {
    return (
      <ContactForm
        initial={{ name: adding.name, organization_id: organizationId }}
        onClose={onClose}
        onSaved={onContact}
      />
    )
  }
  return null
}

export function DealForm({ deal, initial, onClose }: Props) {
  const organizations = useOrganizations()
  const contacts = useContacts()
  const now = today()
  const [saved] = useState(() => deal ?? newDealStage(initial?.stage ?? 'new', now))
  const [adding, setAdding] = useState<Adding | null>(null)

  const { register, handleSubmit, control, setValue, getValues, formState } = useForm<Values>({
    defaultValues: startingValues(deal, initial, saved),
  })
  const organizationId = useWatch({ control, name: 'organization_id' })
  const stage = useWatch({ control, name: 'stage' })
  const { errors } = formState

  const save = useSave((values: Values) =>
    deal ? api(`/deals/${deal.id}`, 'PUT', values) : api('/deals', 'POST', values),
  )
  const submit = handleSubmit((values) => save.mutate(values, { onSuccess: onClose }))

  const changeStage = (next: Stage) => {
    const fields = fieldsForStage(next, getValues(), saved, now)
    setValue('stage', next)
    setValue('probability', fields.probability)
    setValue('close_date', fields.close_date)
  }

  const chooseOrganization = (id: number | null) => {
    if (id !== getValues('organization_id')) setValue('contact_id', null)
    setValue('organization_id', id, { shouldValidate: formState.isSubmitted })
  }

  return (
    <Modal title={deal ? 'Edit deal' : 'Add deal'} onClose={onClose}>
      <Form onSubmit={submit}>
        <Field label="Name" error={errors.name?.message}>
          {(field) => (
            <input
              {...field}
              {...register('name', {
                validate: (v) => !!v.trim() || 'Enter a name.',
                ...atMost(SHORT_TEXT),
              })}
              autoComplete="off"
            />
          )}
        </Field>
        <div className={formStyles.row}>
          <Field label="Organization" error={errors.organization_id?.message}>
            {(field) => (
              <Controller
                name="organization_id"
                control={control}
                rules={{ validate: (v) => v !== null || 'Choose an organization.' }}
                render={({ field: { value } }) => (
                  <Picker
                    {...field}
                    options={organizations.data?.map((o) => ({ id: o.id, label: o.name })) ?? []}
                    value={value}
                    onChange={chooseOrganization}
                    add={{
                      label: 'Add organization',
                      onAdd: (name) => setAdding({ kind: 'organization', name }),
                    }}
                  />
                )}
              />
            )}
          </Field>
          <Field
            label="Main contact"
            error={errors.contact_id?.message}
            hint={organizationId === null ? 'Choose an organization first.' : undefined}
          >
            {(field) => (
              <Controller
                name="contact_id"
                control={control}
                rules={{ validate: (v) => v !== null || 'Choose a contact.' }}
                render={({ field: { value, onChange } }) => (
                  <Picker
                    {...field}
                    disabled={organizationId === null}
                    options={contactOptions(contacts.data ?? [], organizationId, deal)}
                    value={value}
                    onChange={onChange}
                    add={{
                      label: 'Add contact',
                      onAdd: (name) => setAdding({ kind: 'contact', name }),
                    }}
                  />
                )}
              />
            )}
          </Field>
        </div>
        <div className={formStyles.row}>
          <Field label="Stage">
            {(field) => <Select<Stage> id={field.id} value={stage} onChange={changeStage} options={STAGES} />}
          </Field>
          <Field label="Value (US$)" error={errors.value?.message}>
            {(field) => (
              <input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                className="num"
                {...field}
                {...register('value', {
                  valueAsNumber: true,
                  validate: (v) => {
                    if (!Number.isInteger(v) || v < 0) return 'Enter a value in whole dollars.'
                    return v <= MAX_VALUE || `Use ${money(MAX_VALUE)} or less.`
                  },
                })}
              />
            )}
          </Field>
        </div>
        <div className={formStyles.row}>
          <Field label="Probability (%)" error={errors.probability?.message}>
            {(field) => (
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                className="num"
                {...field}
                {...register('probability', {
                  valueAsNumber: true,
                  validate: (v) => (Number.isInteger(v) && v >= 0 && v <= 100) || 'Enter a whole number from 0 to 100.',
                })}
              />
            )}
          </Field>
          <Field label={isOpen(stage) ? 'Expected close' : 'Closed'} error={errors.close_date?.message}>
            {(field) => (
              <input
                type="date"
                className="num"
                max={isOpen(stage) ? undefined : now}
                {...field}
                {...register('close_date', {
                  validate: (v) => {
                    if (!v) return 'Choose a date.'
                    // A teammate further east may have saved a date that is still tomorrow here
                    const asSaved = deal && !isOpen(deal.stage) && v === deal.close_date
                    const allowed = isOpen(getValues('stage')) || asSaved || v <= now
                    return yearError(v) ?? (allowed || "This date can't be in the future.")
                  },
                })}
              />
            )}
          </Field>
        </div>
        <FormActions saving={save.isPending} onCancel={onClose} error={save.error?.message} />
      </Form>

      <AddRelated
        adding={adding}
        organizationId={organizationId}
        onClose={() => setAdding(null)}
        onOrganization={(organization) => chooseOrganization(organization.id)}
        onContact={(contact) => {
          // The pop-up allows another organization, and then the deal follows the contact there
          chooseOrganization(contact.organization_id)
          setValue('contact_id', contact.id, { shouldValidate: formState.isSubmitted })
        }}
      />
    </Modal>
  )
}
