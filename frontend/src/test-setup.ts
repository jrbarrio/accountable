import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'

import { resetSession } from './test-supabase'

// The real Supabase client is never loaded
vi.mock('./shared/supabase', () => import('./test-supabase'))

// The charts measure themselves with this, which jsdom doesn't have.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// Nor does it say whether the device is set to light or dark. Here it is light.
globalThis.matchMedia ??= (media: string) => ({
  media,
  matches: false,
  onchange: null,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  dispatchEvent: () => false,
})

beforeEach(resetSession)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
