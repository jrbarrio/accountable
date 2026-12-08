import { api } from '../../shared/client'
import { DeleteDialog } from '../../shared/DeleteDialog'
import { useSave } from '../api'

export function DeleteActivity({ id, onClose }: { id: number; onClose: () => void }) {
  const remove = useSave<void>(() => api(`/activities/${id}`, 'DELETE'))
  return (
    <DeleteDialog
      name="this activity"
      refusal={null}
      deleting={remove.isPending}
      error={remove.error?.message}
      onClose={onClose}
      onConfirm={() => remove.mutate(undefined, { onSuccess: onClose })}
    />
  )
}
