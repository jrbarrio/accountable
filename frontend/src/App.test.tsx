import { screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { dashboard, fakeApi, renderApp, signedOut } from './test-utils'

describe('the app (R1)', () => {
  test('reaches every section from every screen, and marks the current one', async () => {
    fakeApi({ 'GET /dashboard': dashboard(), 'GET /organizations': [], 'GET /contacts': [], 'GET /deals': [] })
    const user = renderApp('/')

    const sections = await screen.findByRole('navigation', { name: 'Sections' })
    expect(
      within(sections)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline'])
    expect(within(sections).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')

    for (const name of ['Organizations', 'Contacts', 'Deals']) {
      await user.click(within(sections).getByRole('link', { name }))
      expect(await screen.findByRole('heading', { level: 1, name })).toBeInTheDocument()
      expect(within(sections).getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
    }

    await user.click(within(sections).getByRole('link', { name: 'Pipeline' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Pipeline' })).toBeInTheDocument()
  })

  const ADDRESSES = [
    '/',
    '/organizations',
    '/organizations/1',
    '/contacts',
    '/contacts/1',
    '/deals',
    '/deals/1',
    '/pipeline',
    '/no/such/page',
  ]

  const searchBox = { name: 'Search organizations, contacts and deals' }

  const menuButton = { name: 'Your menu' }

  test.each(ADDRESSES)('has the Copilot button at %s (R52)', async (address) => {
    fakeApi({})
    renderApp(address)

    expect(await screen.findByRole('button', { name: 'Open Copilot' })).toHaveTextContent('Copilot')
  })

  test.each(ADDRESSES)('has the search box and your menu at %s (R44, R47)', async (address) => {
    fakeApi({})
    renderApp(address)

    expect(await screen.findByRole('combobox', searchBox)).toBeInTheDocument()
    expect(screen.getByRole('button', menuButton)).toHaveTextContent('AM')
  })

  test.each(ADDRESSES)('shows only the sign-in screen at %s while signed out (R43)', async (address) => {
    signedOut()
    fakeApi({})
    renderApp(address)

    expect(await screen.findByRole('heading', { level: 2, name: 'Sign in' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', searchBox)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', menuButton)).not.toBeInTheDocument()
  })

  test('an address that leads nowhere says so, and offers the way back', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    const user = renderApp('/no/such/page')

    expect(await screen.findByRole('heading', { name: "This page doesn't exist" })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Go to the dashboard' }))
    expect(await screen.findByText('Open pipeline')).toBeInTheDocument()
  })
})
