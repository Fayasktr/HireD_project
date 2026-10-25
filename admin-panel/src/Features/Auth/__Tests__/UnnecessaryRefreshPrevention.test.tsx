import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse, delay } from 'msw'
import { server } from '@/Test/Setup'
import { routes } from '@/App/Router'
import {
  useAuthStore,
  hasActiveSessionIndicator,
  isExplicitlyLoggedOut,
  setExplicitLogout,
  setSessionActive,
} from '@/Features/Auth/Store/AuthStore'
import {
  resetRestorePromise,
  restoreSessionOnce,
  shouldAttemptSessionRestore,
  useSessionRestore,
} from '@/Features/Auth/Hooks/UseSessionRestore'
import { AUTH_ENDPOINTS } from '@/Features/Auth/Api/Endpoints'
import { authApi } from '@/Features/Auth/Api/AuthApi'
import { httpClient } from '@/Lib/Http/Client'

function renderAppWithBootstrap(initialPath = '/login') {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  function BootstrapApp() {
    useSessionRestore()
    const memoryRouter = createMemoryRouter(routes, {
      initialEntries: [initialPath],
    })
    return <RouterProvider router={memoryRouter} />
  }

  const renderResult = render(
    <QueryClientProvider client={testQueryClient}>
      <BootstrapApp />
    </QueryClientProvider>
  )

  return {
    ...renderResult,
    queryClient: testQueryClient,
  }
}

describe('Unnecessary Refresh Prevention Regression Suite (Tests A to H)', () => {
  let simulatedTime = 1700000000000
  let dateNowSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    useAuthStore.getState().clearSession()
    useAuthStore.getState().setSessionExpired(false)
    resetRestorePromise()
    if (typeof window !== 'undefined' && window.localStorage?.clear) {
      window.localStorage.clear()
    }

    simulatedTime = 1700000000000
    dateNowSpy = vi.spyOn(Date, 'now').mockImplementation(() => simulatedTime)
  })

  afterEach(() => {
    dateNowSpy?.mockRestore?.()
  })

  it('Test A: Logout followed by page refresh makes 0 refresh requests and remains unauthenticated', async () => {
    // 1. Start with an authenticated user
    useAuthStore.getState().setSession({
      accessToken: 'active_token_123',
      expiresIn: 900,
      admin: {
        id: 'adm_001',
        email: 'admin@hired.com',
        name: 'Operations Admin',
        isSuperAdmin: false,
      },
    })
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(hasActiveSessionIndicator()).toBe(true)

    // 2. Perform explicit logout
    setExplicitLogout(true)
    useAuthStore.getState().clearSession()
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(isExplicitlyLoggedOut()).toBe(true)
    expect(hasActiveSessionIndicator()).toBe(false)

    // 3. Track any refresh calls
    let refreshCalls = 0
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({ status: 'error', code: 'UNAUTHORIZED' }, { status: 401 })
      })
    )

    // 4. Simulate page refresh / initial app mount on /login
    expect(shouldAttemptSessionRestore()).toBe(false)
    renderAppWithBootstrap('/login')

    // 5. Verify the login page renders immediately
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    })

    // 6. Verify zero refresh calls were triggered and user remains unauthenticated
    expect(refreshCalls).toBe(0)
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(screen.queryByText(/Authenticating session/i)).not.toBeInTheDocument()
  })

  it('Test B: Invalid credentials return 401, display exact error, trigger 0 refresh calls, and keep dashboard inaccessible', async () => {
    const user = userEvent.setup()
    let refreshCalls = 0

    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        return HttpResponse.json(
          {
            success: false,
            statusCode: 401,
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'Invalid email or password.',
              details: null,
            },
            timestamp: '2026-10-25T15:30:17.992Z',
          },
          { status: 401 }
        )
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({ status: 'error', code: 'UNAUTHORIZED' }, { status: 401 })
      })
    )

    renderAppWithBootstrap('/login')
    simulatedTime += 2000

    // Submit invalid credentials
    await user.type(screen.getByLabelText(/email address/i), 'admin@hired.com')
    await user.type(screen.getByLabelText(/^password$/i), 'IncorrectPassword123!')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    // Error is displayed
    await waitFor(() => {
      expect(screen.getByText('Invalid email or password.')).toBeInTheDocument()
    })

    // Verifications: 0 refresh calls, remains unauthenticated, on login page
    expect(refreshCalls).toBe(0)
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Dashboard' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Authenticating session/i)).not.toBeInTheDocument()
  })

  it('Test C: Initial application load without a session initializes unauthenticated with 0 refresh requests', async () => {
    let refreshCalls = 0
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({ status: 'error', code: 'UNAUTHORIZED' }, { status: 401 })
      })
    )

    expect(hasActiveSessionIndicator()).toBe(false)
    expect(shouldAttemptSessionRestore()).toBe(false)

    renderAppWithBootstrap('/login')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    })

    expect(refreshCalls).toBe(0)
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(screen.queryByText(/Authenticating session/i)).not.toBeInTheDocument()
  })

  it('Test D: Legitimate existing session triggers refresh on load and restores authenticated session', async () => {
    // Mark an active session as existing (e.g. valid refresh cookie present in browser)
    setSessionActive(true)
    let refreshCalls = 0

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'restored_new_token_456',
            expiresIn: 900,
            admin: {
              id: 'adm_legit',
              email: 'legit@hired.com',
              name: 'Legitimate Admin',
              isSuperAdmin: true,
            },
          },
        })
      })
    )

    expect(shouldAttemptSessionRestore()).toBe(true)

    // Run session restoration
    await restoreSessionOnce()

    expect(refreshCalls).toBe(1)
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('restored_new_token_456')
    expect(useAuthStore.getState().admin?.email).toBe('legit@hired.com')
  })

  it('Test E: Expired access token on a protected API triggers refresh and retries original request once', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'old_expired_token',
      expiresIn: 900,
      admin: {
        id: 'adm_001',
        email: 'admin@hired.com',
        name: 'Admin',
        isSuperAdmin: false,
      },
    })

    let tripRequestsCount = 0
    let refreshCalls = 0

    server.use(
      http.get('/api/v1/admin/trips', ({ request }) => {
        tripRequestsCount++
        const auth = request.headers.get('authorization')
        if (auth === 'Bearer old_expired_token') {
          return HttpResponse.json(
            {
              success: false,
              statusCode: 401,
              error: { code: 'TOKEN_EXPIRED', message: 'Access token expired' },
            },
            { status: 401 }
          )
        }
        if (auth === 'Bearer renewed_token_999') {
          return HttpResponse.json({ status: 'success', data: { trips: [{ id: 'trp_1' }] } }, { status: 200 })
        }
        return HttpResponse.json({ status: 'error' }, { status: 403 })
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'renewed_token_999',
            expiresIn: 900,
            user: {
              id: 'adm_001',
              email: 'admin@hired.com',
              name: 'Admin',
              isSuperAdmin: false,
            },
          },
        })
      })
    )

    const response = await httpClient.get('/api/v1/admin/trips')
    expect(response.status).toBe(200)
    expect(refreshCalls).toBe(1)
    expect(tripRequestsCount).toBe(2) // Initial (401) + Retry (200)
    expect(useAuthStore.getState().accessToken).toBe('renewed_token_999')
  })

  it('Test F: Refresh failure on protected request does not recursively loop and clears auth state cleanly', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'invalid_access_token',
      expiresIn: 900,
      admin: {
        id: 'adm_001',
        email: 'admin@hired.com',
        name: 'Admin',
        isSuperAdmin: false,
      },
    })

    let refreshCalls = 0

    server.use(
      http.get('/api/v1/admin/trips', () => {
        return HttpResponse.json({ status: 'error', code: 'UNAUTHORIZED' }, { status: 401 })
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json(
          {
            success: false,
            statusCode: 401,
            error: { code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token expired' },
          },
          { status: 401 }
        )
      })
    )

    let failed = false
    try {
      await httpClient.get('/api/v1/admin/trips')
    } catch {
      failed = true
    }

    expect(failed).toBe(true)
    // Refresh was attempted at most once, no recursive loop
    expect(refreshCalls).toBe(1)
    // Auth state was cleared
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('Test G: Logout during an in-flight refresh prevents late response from restoring authentication', async () => {
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, async () => {
        await delay(100)
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'late_zombie_token_000',
            expiresIn: 900,
            admin: { id: 'adm_zombie', email: 'zombie@hired.com', name: 'Zombie', isSuperAdmin: false },
          },
        })
      })
    )

    // Trigger restoreSessionOnce
    const restorePromise = restoreSessionOnce({ force: true })

    // Simulate explicit logout while refresh request is in flight
    setExplicitLogout(true)
    useAuthStore.getState().clearSession()

    // Await late refresh completion
    await restorePromise

    // Verifications: Late token MUST NOT resurrect session
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().admin).toBeNull()
  })

  it('Test H: Login and refresh isolation ensures 401 from login or refresh never triggers another refresh', async () => {
    let refreshCalls = 0

    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        return HttpResponse.json(
          {
            success: false,
            statusCode: 401,
            error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
          },
          { status: 401 }
        )
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json(
          {
            success: false,
            statusCode: 401,
            error: { code: 'INVALID_REFRESH_TOKEN', message: 'Refresh failed.' },
          },
          { status: 401 }
        )
      })
    )

    // 1. Calling login with 401 should NOT trigger refresh
    let loginFailed = false
    try {
      await authApi.login({ email: 'test@hired.com', password: 'wrong' })
    } catch {
      loginFailed = true
    }
    expect(loginFailed).toBe(true)
    expect(refreshCalls).toBe(0)

    // 2. Calling refresh with 401 should NOT recursively trigger another refresh
    let refreshFailed = false
    try {
      await authApi.refresh()
    } catch {
      refreshFailed = true
    }
    expect(refreshFailed).toBe(true)
    expect(refreshCalls).toBe(1) // called once, not retried recursively
  })
})
