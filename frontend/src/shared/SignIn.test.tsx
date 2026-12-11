import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'

import { auth } from '../test-supabase'
import { SignIn } from './SignIn'

const field = (label: string) => screen.getByLabelText(label)
const button = () => screen.getByRole('button', { name: 'Sign in' })

async function fillIn() {
  const user = userEvent.setup()
  await user.type(field('Email'), 'jane.okafor@acme.example')
  await user.type(field('Password'), 'a-long-password')
  return user
}

describe('the sign-in screen (R42)', () => {
  test('asks for an email and password, with no way to sign up or reset', () => {
    render(<SignIn ended={false} />)

    expect(screen.getByRole('heading', { level: 1, name: 'Accountable' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByText('No account? Ask whoever runs Accountable.')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByText(/sign-in has ended/)).not.toBeInTheDocument()
  })

  test('says when the last sign-in ended', () => {
    render(<SignIn ended />)

    expect(screen.getByRole('status')).toHaveTextContent('Your sign-in has ended. Sign in again.')
  })

  test('an empty field says so beside it, and nothing is sent', async () => {
    render(<SignIn ended={false} />)

    await userEvent.click(button())

    expect(await screen.findByText('Enter your email.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(field('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(auth.signInWithPassword).not.toHaveBeenCalled()
  })

  test('sends what was typed, and cannot be pressed again while it does', async () => {
    let finish = () => {}
    auth.signInWithPassword.mockImplementation(
      () => new Promise((resolve) => (finish = () => resolve({ error: null }))),
    )
    render(<SignIn ended={false} />)
    const user = await fillIn()

    await user.click(button())
    expect(button()).toBeDisabled()
    await user.click(button())

    expect(auth.signInWithPassword).toHaveBeenCalledExactlyOnceWith({
      email: 'jane.okafor@acme.example',
      password: 'a-long-password',
    })
    finish()
    await expect.poll(() => button().hasAttribute('disabled')).toBe(false)
  })

  test.each([
    ['a wrong password', { code: 'invalid_credentials', status: 400 }, "That email and password don't match."],
    ['too many tries', { status: 429 }, 'Too many tries. Wait a minute, then try again.'],
    ['no connection', { status: 0 }, "Couldn't sign in. Check your connection, then try again."],
  ])('says why after %s', async (_, error, message) => {
    auth.signInWithPassword.mockResolvedValue({ error })
    render(<SignIn ended={false} />)
    const user = await fillIn()

    await user.click(button())

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(button()).toBeEnabled()
  })
})
