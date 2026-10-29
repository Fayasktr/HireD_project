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
    const storageMock: Storage = Object.create(Storage.prototype, {
      getItem: {
        value: (key: string) => store.get(key) ?? null,
        writable: true,
        configurable: true,
      },
      setItem: {
        value: function (this: Storage, key: string, value: string) {
          try {
            Storage.prototype.setItem.call(this, key, String(value))
          } catch {
            // ignore experimental Node warning/error
          }
          store.set(key, String(value))
        },
        writable: true,
        configurable: true,
      },
      removeItem: {
        value: function (this: Storage, key: string) {
          try {
            Storage.prototype.removeItem.call(this, key)
          } catch {
            // ignore
          }
          store.delete(key)
        },
        writable: true,
        configurable: true,
      },
      clear: {
        value: function (this: Storage) {
          try {
            Storage.prototype.clear.call(this)
          } catch {
            // ignore
          }
          store.clear()
        },
        writable: true,
        configurable: true,
      },
      key: {
        value: (index: number) => Array.from(store.keys())[index] ?? null,
        writable: true,
        configurable: true,
      },
      length: {
        get: () => store.size,
        configurable: true,
      },
    })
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

