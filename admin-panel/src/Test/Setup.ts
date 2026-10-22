import '@testing-library/jest-dom'
import { setupServer } from 'msw/node'
import { handlers, resetTestDatabase } from '@/Test/Handlers'
import { beforeAll, afterEach, afterAll } from 'vitest'
import { cleanup } from '@testing-library/react'

export const server = setupServer(...handlers)

beforeAll(() => server.listen())
afterEach(() => {
  cleanup()
  server.resetHandlers()
  resetTestDatabase()
  try {
    if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.clear === 'function') {
      window.localStorage.clear()
    }
  } catch {
    // ignore
  }
})
afterAll(() => server.close())

