import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'

import { dashboard, fakeApi } from './test-utils'

test('starts the app in the page’s root, on the dashboard (R1)', async () => {
  document.body.innerHTML = '<div id="root"></div>'
  fakeApi({ 'GET /dashboard': dashboard() })

  await import('./main')

  expect(await screen.findByRole('navigation', { name: 'Sections' })).toBeInTheDocument()
  expect(await screen.findByText('Open pipeline')).toBeInTheDocument()
})
