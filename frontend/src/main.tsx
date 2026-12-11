import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource/instrument-serif'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'

import App from './App'
import { ApiError } from './shared/client'
import { SessionProvider } from './shared/session'
import { Toasts } from './shared/toasts'

const queryClient = new QueryClient({
  defaultOptions: {
    // Sent even when the browser says it's offline, so a save fails at once rather than waiting to be sent.
    queries: {
      networkMode: 'always',
      // Asking again won't change a "not found" or a refusal.
      retry: (failures, error) =>
        failures < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
    mutations: { networkMode: 'always' },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* Address changes apply at once, so a search box kept in the address types normally */}
      <BrowserRouter useTransitions={false}>
        <Toasts>
          <SessionProvider>
            <App />
          </SessionProvider>
        </Toasts>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
