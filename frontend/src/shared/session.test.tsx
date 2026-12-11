import { QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'

import {
  auth,
  authChange,
  dashboard,
  deal,
  fakeApi,
  lostConnection,
  refusal,
  renderApp,
  SIGNED_IN_AS,
  signedOut,
  testQueryClient,
} from '../test-utils'
import { SessionProvider, useSession } from './session'

const ENDED = 'Your sign-in has ended. Sign in again.'
const detail = { ...deal(), activities: [], delete_refusal: null }

const signInScreen = () => screen.findByRole('heading', { level: 2, name: 'Sign in' })
const dealHeading = () => screen.findByRole('heading', { level: 1, name: 'Website rebuild' })

async function signIn() {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), 'jane.okafor@acme.example')
  await user.type(screen.getByLabelText('Password'), 'a-long-password')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

/** One browser tab's worth of what the rest of the app sees */
function Tab({ name }: { name: string }) {
  const { status, email, signOut } = useSession()
  if (status !== 'signed-in') return <p>{`${name} ${status}`}</p>
  return (
    <button type="button" onClick={() => void signOut()}>
      {`Sign out of ${name}, ${email}`}
    </button>
  )
}

function renderTab(name: string, queryClient = testQueryClient()) {
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <Tab name={name} />
      </SessionProvider>
    </QueryClientProvider>,
  )
}

describe('signed out (R43)', () => {
  test('says "Loading…" while it looks for a sign-in, so the sign-in screen does not flash up', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    renderApp('/')

    expect(screen.getByText('Loading…')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument()

    expect(await screen.findByText('Open pipeline')).toBeInTheDocument()
  })

  test('shows the sign-in screen with no message, and asks for no data', async () => {
    signedOut()
    const { calls } = fakeApi({})
    renderApp('/contacts/1')

    expect(await signInScreen()).toBeInTheDocument()
    expect(screen.queryByText(ENDED)).not.toBeInTheDocument()
    expect(calls).toEqual([])
  })

  test('keeps the address, so signing in lands on the page that was asked for', async () => {
    signedOut()
    fakeApi({ 'GET /deals/1': detail })
    renderApp('/deals/1')
    await signInScreen()

    await signIn()

    expect(await dealHeading()).toBeInTheDocument()
  })
})

describe('a sign-in that ends', () => {
  test('brings back the screen with a message when the API refuses it', async () => {
    fakeApi({ 'GET /deals/1': refusal(401, 'Sign in to continue.') })
    renderApp('/deals/1')

    expect(await signInScreen()).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(ENDED)
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  test('brings back the screen with a message when it cannot be renewed', async () => {
    fakeApi({ 'GET /deals/1': detail })
    renderApp('/deals/1')
    await dealHeading()

    act(() => authChange('SIGNED_OUT')) // as Supabase does when it turns the renewal down

    expect(await signInScreen()).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(ENDED)
  })

  test('is kept through a lost connection, with what was typed', async () => {
    fakeApi({ 'GET /deals/1': detail })
    const user = renderApp('/deals/1')
    await dealHeading()
    await user.type(screen.getByLabelText('What happened?'), 'Agreed the scope')

    auth.getSession.mockResolvedValue({ data: { session: null }, error: lostConnection() })
    await user.click(screen.getByRole('button', { name: 'Log call' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't reach Accountable.")
    expect(screen.getByLabelText('What happened?')).toHaveValue('Agreed the scope')
    expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument()
  })

  test('is not taken for ended when it cannot be renewed at the start, and returns with the connection', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: lostConnection() })
    fakeApi({ 'GET /deals/1': detail })
    renderApp('/deals/1')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't reach Accountable. Check your connection, then reload.",
    )
    expect(screen.queryByRole('heading', { name: 'Sign in' })).not.toBeInTheDocument()

    auth.getSession.mockReset()
    act(() => authChange('TOKEN_REFRESHED', SIGNED_IN_AS))

    expect(await dealHeading()).toBeInTheDocument()
  })
})

describe('signing out', () => {
  test('forgets what was loaded, and signs out this browser only', async () => {
    const queryClient = testQueryClient()
    queryClient.setQueryData(['deals'], [deal()])
    renderTab('the app', queryClient)

    await userEvent.click(await screen.findByRole('button', { name: `Sign out of the app, ${SIGNED_IN_AS}` }))

    expect(await screen.findByText('the app signed-out')).toBeInTheDocument()
    expect(auth.signOut).toHaveBeenCalledExactlyOnceWith({ scope: 'local' })
    expect(queryClient.getQueryData(['deals'])).toBeUndefined()
  })

  test('signs out the other tabs too, without calling it an ended sign-in', async () => {
    fakeApi({ 'GET /deals/1': detail })
    renderApp('/deals/1')
    const other = renderTab('another tab')
    await dealHeading()

    const button = await within(other.container).findByRole('button')
    await userEvent.click(button)

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument())
    expect(screen.queryByText(ENDED)).not.toBeInTheDocument()
  })

  test('still says so when a later sign-in ends by itself', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    renderApp('/')
    const tab = renderTab('another tab')
    await userEvent.click(await within(tab.container).findByRole('button'))
    await signInScreen()

    await signIn()
    await screen.findByText('Open pipeline')
    act(() => authChange('SIGNED_OUT'))

    expect(await screen.findByRole('status')).toHaveTextContent(ENDED)
  })
})
