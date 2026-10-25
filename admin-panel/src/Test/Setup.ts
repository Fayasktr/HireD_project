import '@testing-library/jest-dom'
import { setupServer } from 'msw/node'
import { handlers, resetTestDatabase } from '@/Test/Handlers'
import { beforeAll, afterEach, afterAll } from 'vitest'
import { cleanup } from '@testing-library/react'

if (typeof window !== 'undefined') {
  let needsMock = false
  try {
    window.localStorage.getItem('__init_check__')
  } catch {
    needsMock = true
  }

  if (needsMock || !window.localStorage || typeof window.localStorage.getItem !== 'function') {
    const store = new Map<string, string>()
    const storageMock: Storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, String(value))
      },
      removeItem: (key: string) => {
        store.delete(key)
      },
      clear: () => {
        store.clear()
      },
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      get length() {
        return store.size
      },
    }
    Object.defineProperty(window, 'localStorage', {
      value: storageMock,
      writable: true,
      configurable: true,
    })
  }
}

import { resetSessionExpirationState } from '@/Features/Auth/Services/SessionExpirationManager'

export const server = setupServer(...handlers)

beforeAll(() => server.listen())
afterEach(() => {
  cleanup()
  resetSessionExpirationState()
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

