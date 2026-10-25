import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetRestorePromise } from '@/Features/Auth/Hooks/UseSessionRestore'
import { AUTH_ENDPOINTS } from '@/Features/Auth/Api/Endpoints'
import { httpClient } from '@/Lib/Http/Client'
import { SessionExpirationBanner } from '@/Features/Auth/Components/SessionExpirationBanner'
import {
  triggerSessionExpiration,
  resetSessionExpirationState,
  setSessionExpirationNavigateHandler,
  SESSION_EXPIRED_MESSAGE,
  DEFAULT_EXPIRATION_WARNING_DURATION_MS,
  MIN_EXPIRATION_WARNING_DURATION_MS,
  MAX_EXPIRATION_WARNING_DURATION_MS,
} from '@/Features/Auth/Services/SessionExpirationManager'

function renderTestApp(initialPath = '/dashboard') {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  const memoryRouter = createMemoryRouter(routes, {
    initialEntries: [initialPath],
  })

  setSessionExpirationNavigateHandler((target) => {
    memoryRouter.navigate(target)
  })

  const renderResult = render(
    <QueryClientProvider client={testQueryClient}>
      <SessionExpirationBanner />
      <RouterProvider router={memoryRouter} />
    </QueryClientProvider>
  )

  return {
    ...renderResult,
    queryClient: testQueryClient,
    router: memoryRouter,
  }
}

describe('Session Expiration Warning & Automatic Redirect Suite', () => {
  beforeEach(() => {
    vi.useRealTimers()
    resetSessionExpirationState()
    resetRestorePromise()
    useAuthStore.getState().clearSession()
    useAuthStore.getState().setSessionExpired(false)
    useAuthStore.getState().setSessionExpiredWarning(false)
    if (typeof window !== 'undefined' && window.localStorage?.clear) {
      window.localStorage.clear()
    }
  })

  afterEach(() => {
    vi.useRealTimers()
    resetSessionExpirationState()
    setSessionExpirationNavigateHandler(null)
  })

  // Scenario A: Access token expired, refresh succeeds
  it('Scenario A: access token expired, refresh succeeds -> retries request, 0 warnings, keeps admin authenticated', async () => {
    let refreshCalls = 0
    let apiCalls = 0

    useAuthStore.getState().setSession({
      accessToken: 'expired_access_token',
      expiresIn: 900,
      admin: { id: 'adm_1', email: 'ops@hired.com', name: 'Ops Admin', isSuperAdmin: true },
    })

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'refreshed_access_token_abc',
            expiresIn: 900,
            admin: { id: 'adm_1', email: 'ops@hired.com', name: 'Ops Admin', isSuperAdmin: true },
          },
        })
      }),
      http.get('/api/v1/admin/test-resource', ({ request }) => {
        apiCalls++
        const authHeader = request.headers.get('Authorization')
        if (authHeader !== 'Bearer refreshed_access_token_abc') {
          return HttpResponse.json({ statusCode: 401, error: { code: 'UNAUTHORIZED' } }, { status: 401 })
        }
        return HttpResponse.json({
          status: 'success',
          data: { items: ['item1', 'item2'] },
        })
      })
    )

    renderTestApp('/dashboard')

    // Make an API request through httpClient that initially fails with 401
    const res = await httpClient.get('/api/v1/admin/test-resource')
    expect(res.status).toBe(200)
    expect(res.data.data).toEqual({ items: ['item1', 'item2'] })

    expect(refreshCalls).toBe(1)
    expect(apiCalls).toBe(2) // 1st 401, 2nd retry after refresh
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('refreshed_access_token_abc')

    // Expiration warning MUST NOT be shown
    expect(screen.queryByTestId('session-expiration-banner')).not.toBeInTheDocument()
    expect(screen.queryByText(SESSION_EXPIRED_MESSAGE)).not.toBeInTheDocument()
  })

  // Scenario B: Access token and refresh session expired
  it('Scenario B: access token and refresh session expired -> shows warning ~2s [1.5-2.5s], then dismisses & redirects', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'expired_access_token',
      expiresIn: 900,
      admin: { id: 'adm_1', email: 'ops@hired.com', name: 'Ops Admin', isSuperAdmin: true },
    })

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        return HttpResponse.json(
          { statusCode: 401, error: { code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token expired' } },
          { status: 401 }
        )
      }),
      http.get('/api/v1/admin/test-expired', () => {
        return HttpResponse.json({ statusCode: 401, error: { code: 'UNAUTHORIZED' } }, { status: 401 })
      })
    )

    const { router } = renderTestApp('/orders')

    // Trigger the failing request
    let caughtError: unknown
    try {
      await httpClient.get('/api/v1/admin/test-expired')
    } catch (e) {
      caughtError = e
    }
    expect(caughtError).toBeDefined()

    // 1. Immediately: warning banner is visible
    const banner = screen.getByTestId('session-expiration-banner')
    expect(banner).toBeInTheDocument()
    expect(banner).toHaveTextContent('Your session has expired. Please sign in again.')

    // 2. Protected operations prevented immediately
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()

    // 3. User is NOT redirected immediately (at 0ms)
    expect(router.state.location.pathname).toBe('/orders')

    // 4. At 800ms: still within warning duration (minimum 1.5s), banner remains visible
    await new Promise((resolve) => setTimeout(resolve, 800))
    expect(screen.getByTestId('session-expiration-banner')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/orders')

    // 5. At 2100ms (default 2000ms duration has elapsed within 1.5s - 2.5s window):
    // Banner dismisses and redirect to /login completes
    await waitFor(
      () => {
        expect(screen.queryByTestId('session-expiration-banner')).not.toBeInTheDocument()
        expect(router.state.location.pathname).toBe('/login')
        expect(router.state.location.search).toContain('from=%2Forders')
      },
      { timeout: 2500 }
    )
  })

  // Timing bounds verification: enforce clamp to [1500ms, 2500ms] with 2000ms default
  it('Scenario B (timing bounds): clamps duration between 1500ms and 2500ms, defaulting to 2000ms', () => {
    vi.useFakeTimers()
    try {
      useAuthStore.getState().setSession({
        accessToken: 'tok',
        expiresIn: 900,
        admin: { id: 'adm', email: 'adm@hired.com', name: 'Adm', isSuperAdmin: false },
      })

      expect(DEFAULT_EXPIRATION_WARNING_DURATION_MS).toBe(2000)
      expect(MIN_EXPIRATION_WARNING_DURATION_MS).toBe(1500)
      expect(MAX_EXPIRATION_WARNING_DURATION_MS).toBe(2500)

      let redirected = false
      // Test duration < min (e.g. 500ms) gets clamped to 1500ms
      triggerSessionExpiration({ durationMs: 500, onRedirect: () => { redirected = true } })
      expect(useAuthStore.getState().sessionExpiredWarning).toBe(true)

      // At 1400ms: should NOT have redirected yet
      vi.advanceTimersByTime(1400)
      expect(redirected).toBe(false)

      // At 1550ms: clamped minimum duration reached
      vi.advanceTimersByTime(150)
      expect(redirected).toBe(true)
      expect(useAuthStore.getState().sessionExpiredWarning).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })

  // Scenario C: Multiple requests fail simultaneously
  it('Scenario C: multiple concurrent requests failing 401 trigger only 1 expiration warning and 1 redirect timer', async () => {
    let refreshCalls = 0
    useAuthStore.getState().setSession({
      accessToken: 'expired_access_token',
      expiresIn: 900,
      admin: { id: 'adm_1', email: 'ops@hired.com', name: 'Ops Admin', isSuperAdmin: true },
    })

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, async () => {
        refreshCalls++
        return HttpResponse.json(
          { statusCode: 401, error: { code: 'INVALID_REFRESH_TOKEN', message: 'Invalid session' } },
          { status: 401 }
        )
      }),
      http.get('/api/v1/admin/concurrent_a', () => HttpResponse.json({ statusCode: 401 }, { status: 401 })),
      http.get('/api/v1/admin/concurrent_b', () => HttpResponse.json({ statusCode: 401 }, { status: 401 })),
      http.get('/api/v1/admin/concurrent_c', () => HttpResponse.json({ statusCode: 401 }, { status: 401 }))
    )

    const { router } = renderTestApp('/orders')

    // Fire 3 simultaneous requests
    const results = await Promise.allSettled([
      httpClient.get('/api/v1/admin/concurrent_a'),
      httpClient.get('/api/v1/admin/concurrent_b'),
      httpClient.get('/api/v1/admin/concurrent_c'),
    ])
    expect(results.every((r) => r.status === 'rejected')).toBe(true)

    // Exactly 1 refresh invocation
    expect(refreshCalls).toBe(1)

    // Exactly 1 warning banner rendered
    const banners = screen.getAllByTestId('session-expiration-banner')
    expect(banners).toHaveLength(1)

    // After ~2 seconds, banner dismissed and routed to login once
    await waitFor(
      () => {
        expect(screen.queryByTestId('session-expiration-banner')).not.toBeInTheDocument()
        expect(router.state.location.pathname).toBe('/login')
        expect(router.state.location.search).toContain('from=%2Forders')
      },
      { timeout: 2500 }
    )
  })

  // Scenario D: Invalid login credentials
  it('Scenario D: invalid login credentials -> displays login error, never displays session-expiration warning or triggers refresh', async () => {
    let refreshCalls = 0
    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        return HttpResponse.json(
          {
            statusCode: 401,
            error: { code: 'INVALID_CREDENTIALS', message: 'Incorrect email or password.' },
          },
          { status: 401 }
        )
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({ status: 'ok' })
      })
    )

    const user = userEvent.setup()
    renderTestApp('/login')

    const emailInput = screen.getByLabelText(/email address/i)
    const passwordInput = screen.getByLabelText(/^password$/i)
    const submitBtn = screen.getByRole('button', { name: /^sign in$/i })

    // Wait past anti-bot time trap (>1500ms in test mode)
    await new Promise((resolve) => setTimeout(resolve, 1600))

    await user.type(emailInput, 'wrong@hired.com')
    await user.type(passwordInput, 'WrongPassword123!')
    await user.click(submitBtn)

    await waitFor(() => {
      expect(screen.getByText('Incorrect email or password.')).toBeInTheDocument()
    })

    // Expiration warning banner MUST NOT appear
    expect(screen.queryByTestId('session-expiration-banner')).not.toBeInTheDocument()
    expect(screen.queryByText(SESSION_EXPIRED_MESSAGE)).not.toBeInTheDocument()
    expect(refreshCalls).toBe(0)
    expect(useAuthStore.getState().sessionExpiredWarning).toBe(false)
  })

  // Scenario E: Temporary network or server failure
  it('Scenario E: server 500 or network failure -> preserves session, does not falsely declare session expired', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'valid_access_token_xyz',
      expiresIn: 900,
      admin: { id: 'adm_1', email: 'ops@hired.com', name: 'Ops Admin', isSuperAdmin: false },
    })

    server.use(
      http.get('/api/v1/admin/test-server-error', () => {
        return HttpResponse.json({ message: 'Internal Server Error' }, { status: 500 })
      })
    )

    renderTestApp('/dashboard')

    let caughtError: unknown
    try {
      await httpClient.get('/api/v1/admin/test-server-error')
    } catch (e) {
      caughtError = e
    }
    expect(caughtError).toBeDefined()

    // Session remains authenticated, NOT wiped
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('valid_access_token_xyz')

    // Warning banner MUST NOT appear
    expect(screen.queryByTestId('session-expiration-banner')).not.toBeInTheDocument()
    expect(useAuthStore.getState().sessionExpiredWarning).toBe(false)
  })

  // Scenario F: Explicit logout
  it('Scenario F: explicit logout -> signs out normally, cancels any expiration timer, 0 expiration warnings', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'valid_access_token_xyz',
      expiresIn: 900,
      admin: { id: 'adm_1', email: 'ops@hired.com', name: 'Ops Admin', isSuperAdmin: false },
    })

    const user = userEvent.setup()
    const { router } = renderTestApp('/dashboard')

    expect(screen.getByText('Ops Admin')).toBeInTheDocument()

    // Open account menu and trigger sign out
    const accountBtn = screen.getByRole('button', { name: /account menu/i })
    await user.click(accountBtn)
    const signOutBtn = screen.getByRole('button', { name: /^sign out$/i })
    await user.click(signOutBtn)
    const confirmBtn = screen.getByRole('button', { name: /confirm sign out/i })
    await user.click(confirmBtn)

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    })

    expect(router.state.location.pathname).toBe('/login')
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()

    // Expiration warning banner MUST NOT be displayed
    expect(screen.queryByTestId('session-expiration-banner')).not.toBeInTheDocument()
    expect(screen.queryByText(SESSION_EXPIRED_MESSAGE)).not.toBeInTheDocument()
    expect(useAuthStore.getState().sessionExpiredWarning).toBe(false)
  })

  // Scenario G: Login page initialization
  it('Scenario G: login page initialization -> does not trigger refresh, does not re-trigger warning, no infinite loading', async () => {
    let refreshCalls = 0
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({ status: 'ok' })
      })
    )

    renderTestApp('/login')

    // Login page renders promptly
    expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument()

    // No loading spinner screen
    expect(screen.queryByText('Authenticating session...')).not.toBeInTheDocument()

    // No expiration banner
    expect(screen.queryByTestId('session-expiration-banner')).not.toBeInTheDocument()
    expect(useAuthStore.getState().sessionExpiredWarning).toBe(false)

    // No refresh API request simply because /login mounted
    expect(refreshCalls).toBe(0)
  })
})
