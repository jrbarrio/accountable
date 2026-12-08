import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'

import { DeleteDialog } from './DeleteDialog'

test('asks before deleting (R17)', async () => {
  const confirm = vi.fn()
  const close = vi.fn()
  render(<DeleteDialog name="Website rebuild" refusal={null} onConfirm={confirm} onClose={close} />)

  expect(screen.getByRole('dialog', { name: 'Delete Website rebuild?' })).toHaveTextContent(
    "This can't be undone.",
  )
  expect(confirm).not.toHaveBeenCalled()

  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(close).toHaveBeenCalled()
  expect(confirm).not.toHaveBeenCalled()

  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  expect(confirm).toHaveBeenCalledOnce()
})

test('when blocked, gives the reason and the linked records, with no delete button (R18)', () => {
  const reason = 'Northwind can\'t be deleted yet. It has 2 deals. Move or delete them first.'
  render(
    <DeleteDialog name="Northwind" refusal={reason} onConfirm={vi.fn()} onClose={vi.fn()}>
      <p>Linked deal</p>
    </DeleteDialog>,
  )

  const dialog = screen.getByRole('dialog', { name: "Can't delete yet" })
  expect(dialog).toHaveTextContent(reason)
  expect(dialog).toHaveTextContent('Linked deal')
  expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
})

test('offers nothing to press while it checks what is linked', () => {
  render(<DeleteDialog name="Northwind" refusal={undefined} onConfirm={vi.fn()} onClose={vi.fn()} />)
  expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
})
