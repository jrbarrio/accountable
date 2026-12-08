import { useForm } from 'react-hook-form'

import { api } from '../../shared/client'
import { Field, Form, FormActions, formStyles } from '../../shared/Form'
import { Modal } from '../../shared/Modal'
import { useSave } from '../api'
import type { Organization, OrganizationInput } from '../types'

type Props = {
  organization?: Organization
  initialName?: string
  onClose: () => void
  onSaved?: (saved: Organization) => void
}

export function OrganizationForm({ organization, initialName = '', onClose, onSaved }: Props) {
  const { register, handleSubmit, formState } = useForm<OrganizationInput>({
    defaultValues: {
      name: organization?.name ?? initialName,
      website: organization?.website ?? '',
      industry: organization?.industry ?? '',
      notes: organization?.notes ?? '',
    },
  })
  const save = useSave((values: OrganizationInput) =>
    organization
      ? api<Organization>(`/organizations/${organization.id}`, 'PUT', values)
      : api<Organization>('/organizations', 'POST', values),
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
    <Modal title={organization ? 'Edit organization' : 'Add organization'} onClose={onClose}>
      <Form onSubmit={submit}>
        <Field label="Name" error={formState.errors.name?.message}>
          {(control) => (
            <input
              {...control}
              {...register('name', { validate: (v) => !!v.trim() || 'Enter a name.' })}
              autoComplete="off"
            />
          )}
        </Field>
        <div className={formStyles.row}>
          <Field label="Industry">{(control) => <input {...control} {...register('industry')} />}</Field>
          <Field label="Website">{(control) => <input {...control} {...register('website')} />}</Field>
        </div>
        <Field label="Notes">{(control) => <textarea rows={3} {...control} {...register('notes')} />}</Field>
        <FormActions saving={save.isPending} onCancel={onClose} error={save.error?.message} />
      </Form>
    </Modal>
  )
}
