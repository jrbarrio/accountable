import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'

import { auth, SIGNED_IN_AS, testQueryClient } from '../test-utils'
import { SessionProvider } from './session'
import { UserMenu } from './UserMenu'

const mode = () => document.documentElement.dataset.mode
const theme = (name: string) => screen.getByRole('menuitemradio', { name })

afterEach(() => {
  delete document.documentElement.dataset.mode
  delete document.documentElement.dataset.theme
})

async function openMenu() {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={testQueryClient()}>
      <SessionProvider>
        <UserMenu />
      </SessionProvider>
    </QueryClientProvider>,
  )
  // The initials show once the session has loaded
  await screen.findByText('AM')
  await user.click(screen.getByRole('button', { name: 'Your menu' }))
  await screen.findByRole('menu')
  return user
}

test('the button has the person’s initials, and the menu their name and email (R44, R46)', async () => {
  await openMenu()

  expect(screen.getByRole('button', { name: 'Your menu', hidden: true })).toHaveTextContent('AM')
  expect(screen.getByText('Alex Morgan')).toBeInTheDocument()
  expect(screen.getByText(SIGNED_IN_AS)).toBeInTheDocument()
  expect(screen.getByRole('menu')).toHaveAccessibleDescription(`Alex Morgan ${SIGNED_IN_AS}`)
})

test('offers the three themes, with the current one ticked (R3)', async () => {
  document.documentElement.dataset.theme = 'system'

  await openMenu()

  expect(screen.getByRole('group', { name: 'Theme' })).toBeInTheDocument()
  expect(screen.getAllByRole('menuitemradio').map((item) => item.textContent)).toEqual(['Light', 'Dark', 'System'])
  expect(theme('System')).toBeChecked()
  expect(theme('Light')).not.toBeChecked()
  expect(theme('Dark')).not.toBeChecked()
})

test('choosing a theme applies it, saves it and moves the tick (R3)', async () => {
  const user = await openMenu()
  expect(theme('Light')).toBeChecked()

  await user.click(theme('Dark'))

  expect(mode()).toBe('dark')
  expect(localStorage.getItem('accountable-mode')).toBe('dark')
  expect(theme('Dark')).toBeChecked()
  expect(theme('Light')).not.toBeChecked()
})

test('“Sign out” signs out this browser (R44)', async () => {
  const user = await openMenu()

  await user.click(screen.getByRole('menuitem', { name: 'Sign out' }))

  expect(auth.signOut).toHaveBeenCalledExactlyOnceWith({ scope: 'local' })
})
