import { screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'

import { dashboard, fakeApi, renderApp } from './test-utils'

describe('the app (R1)', () => {
  test('reaches every section from every screen, and marks the current one', async () => {
    fakeApi({ 'GET /dashboard': dashboard(), 'GET /organizations': [], 'GET /contacts': [], 'GET /deals': [] })
    const user = renderApp('/')

    const sections = screen.getByRole('navigation', { name: 'Sections' })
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

  test.each([
    '/',
    '/organizations',
    '/organizations/1',
    '/contacts',
    '/contacts/1',
    '/deals',
    '/deals/1',
    '/pipeline',
    '/no/such/page',
  ])('has the mode toggle at %s (R3)', (address) => {
    fakeApi({})
    renderApp(address)

    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument()
  })

  test('an address that leads nowhere says so, and offers the way back', async () => {
    fakeApi({ 'GET /dashboard': dashboard() })
    const user = renderApp('/no/such/page')

    expect(await screen.findByRole('heading', { name: "This page doesn't exist" })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Go to the dashboard' }))
    expect(await screen.findByText('Open pipeline')).toBeInTheDocument()
  })
})
