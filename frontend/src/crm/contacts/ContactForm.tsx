import { Controller, useForm } from 'react-hook-form'

import { api } from '../../shared/client'
import { atMost, Field, Form, FormActions, formStyles } from '../../shared/Form'
import { Modal } from '../../shared/Modal'
import { Picker } from '../../shared/Picker'
import { Select } from '../../shared/Select'
import { useOrganizations, useSave } from '../api'
import { STATUSES } from '../stages'
import { SHORT_TEXT, type Contact, type ContactInput, type Status } from '../types'

type Props = {
  contact?: Contact
  /** Values to start a new contact with */
  initial?: { name?: string; organization_id?: number }
  onClose: () => void
  onSaved?: (saved: Contact) => void
}

type Values = Omit<ContactInput, 'organization_id'> & { organization_id: number | null }

function startingValues(contact: Contact | undefined, initial: Props['initial']): Values {
  if (!contact) {
    return {
      name: initial?.name ?? '',
      organization_id: initial?.organization_id ?? null,
      status: 'lead',
      email: '',
      phone: '',
      job_title: '',
    }
  }
  const { name, organization_id, status, email, phone, job_title } = contact
  return { name, organization_id, status, email, phone, job_title }
}

export function ContactForm({ contact, initial, onClose, onSaved }: Props) {
  const organizations = useOrganizations()
  const { register, handleSubmit, control, formState } = useForm<Values>({
    defaultValues: startingValues(contact, initial),
  })
  const save = useSave((values: Values) =>
    contact ? api<Contact>(`/contacts/${contact.id}`, 'PUT', values) : api<Contact>('/contacts', 'POST', values),
  )
  const submit = handleSubmit((values) =>
    save.mutate(values, {
      onSuccess: (saved) => {
        onSaved?.(saved)
        onClose()
      },
    }),
  )

  return (
    <Modal title={contact ? 'Edit contact' : 'Add contact'} onClose={onClose}>
      <Form onSubmit={submit}>
        <Field label="Name" error={formState.errors.name?.message}>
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
          <Field label="Organization" error={formState.errors.organization_id?.message}>
            {(field) => (
              <Controller
                name="organization_id"
                control={control}
                rules={{ validate: (v) => v !== null || 'Choose an organization.' }}
                render={({ field: { value, onChange } }) => (
                  <Picker
                    {...field}
                    options={organizations.data?.map((o) => ({ id: o.id, label: o.name })) ?? []}
                    value={value}
                    onChange={onChange}
                  />
                )}
              />
            )}
          </Field>
          <Field label="Status">
            {(field) => (
              <Controller
                name="status"
                control={control}
                render={({ field: { value, onChange } }) => (
                  <Select<Status> id={field.id} value={value} onChange={onChange} options={STATUSES} />
                )}
              />
            )}
          </Field>
        </div>
        <Field label="Job title" error={formState.errors.job_title?.message}>
          {(field) => <input {...field} {...register('job_title', atMost(SHORT_TEXT))} />}
        </Field>
        <div className={formStyles.row}>
          <Field label="Email" error={formState.errors.email?.message}>
            {(field) => <input type="email" {...field} {...register('email', atMost(SHORT_TEXT))} />}
          </Field>
          <Field label="Phone" error={formState.errors.phone?.message}>
            {(field) => <input type="tel" className="num" {...field} {...register('phone', atMost(SHORT_TEXT))} />}
          </Field>
        </div>
        <FormActions saving={save.isPending} onCancel={onClose} error={save.error?.message} />
      </Form>
    </Modal>
  )
}
