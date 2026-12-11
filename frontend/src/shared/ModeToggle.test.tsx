import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'

import { ModeToggle } from './ModeToggle'

const pageMode = () => document.documentElement.dataset.mode
const saved = () => localStorage.getItem('accountable-mode')
const toggle = (name: string) => screen.getByRole('button', { name })

afterEach(() => {
  vi.restoreAllMocks()
  delete document.documentElement.dataset.mode
  localStorage.clear()
})

test('starts light, offering dark mode', () => {
  render(<ModeToggle />)

  expect(toggle('Switch to dark mode')).toBeInTheDocument()
  expect(pageMode()).toBeUndefined()
})

test('a click switches the page and saves the choice, and a second click goes back', async () => {
  const user = userEvent.setup()
  render(<ModeToggle />)

  await user.click(toggle('Switch to dark mode'))
  expect(pageMode()).toBe('dark')
  expect(saved()).toBe('dark')

  await user.click(toggle('Switch to light mode'))
  expect(pageMode()).toBe('light')
  expect(saved()).toBe('light')
  expect(toggle('Switch to dark mode')).toBeInTheDocument()
})

test('on a page that is already dark, it offers light mode', () => {
  document.documentElement.dataset.mode = 'dark'
  render(<ModeToggle />)

  expect(toggle('Switch to light mode')).toBeInTheDocument()
})

test('still switches when the browser blocks storage', async () => {
  const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError')
  })
  const user = userEvent.setup()
  render(<ModeToggle />)

  await user.click(toggle('Switch to dark mode'))

  expect(blocked).toHaveBeenCalled()
  expect(pageMode()).toBe('dark')
  expect(toggle('Switch to light mode')).toBeInTheDocument()
})
