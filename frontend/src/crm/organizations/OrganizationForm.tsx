import { useForm } from 'react-hook-form'

import { api } from '../../shared/client'
import { atMost, Field, Form, FormActions, formStyles } from '../../shared/Form'
import { Modal } from '../../shared/Modal'
import { useSave } from '../api'
import { LONG_TEXT, SHORT_TEXT, type Organization, type OrganizationInput } from '../types'

type Props = {
  organization?: Organization
  initialName?: string
  onClose: () => void
  onSaved?: (saved: Organization) => void
}

function startingValues(organization: Organization | undefined, initialName: string): OrganizationInput {
  if (!organization) return { name: initialName, website: '', industry: '', notes: '' }
  const { name, website, industry, notes } = organization
  return { name, website, industry, notes }
}

export function OrganizationForm({ organization, initialName = '', onClose, onSaved }: Props) {
  const { register, handleSubmit, formState } = useForm<OrganizationInput>({
    defaultValues: startingValues(organization, initialName),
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
              {...register('name', {
                validate: (v) => !!v.trim() || 'Enter a name.',
                ...atMost(SHORT_TEXT),
              })}
              autoComplete="off"
            />
          )}
        </Field>
        <div className={formStyles.row}>
          <Field label="Industry" error={formState.errors.industry?.message}>
            {(control) => <input {...control} {...register('industry', atMost(SHORT_TEXT))} />}
          </Field>
          <Field label="Website" error={formState.errors.website?.message}>
            {(control) => <input {...control} {...register('website', atMost(SHORT_TEXT))} />}
          </Field>
        </div>
        <Field label="Notes" error={formState.errors.notes?.message}>
          {(control) => <textarea rows={3} {...control} {...register('notes', atMost(LONG_TEXT))} />}
        </Field>
        <FormActions saving={save.isPending} onCancel={onClose} error={save.error?.message} />
      </Form>
    </Modal>
  )
}
