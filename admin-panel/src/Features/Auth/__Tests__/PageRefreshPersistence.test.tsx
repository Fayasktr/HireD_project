import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { routes } from '@/App/Router'
import {
  useAuthStore,
  ACCESS_TOKEN_KEY,
  TOKEN_EXPIRY_KEY,
  ADMIN_STORAGE_KEY,
  SESSION_ACTIVE_KEY,
  EXPLICIT_LOGOUT_KEY,
  persistToken,
  rehydrateAuthStore,
  setSessionActive,
} from '@/Features/Auth/Store/AuthStore'
import {
  useSessionRestore,
  resetRestorePromise,
  restoreSessionOnce,
} from '@/Features/Auth/Hooks/UseSessionRestore'
import { AUTH_ENDPOINTS } from '@/Features/Auth/Api/Endpoints'
import { httpClient } from '@/Lib/Http/Client'

function TestAppContent({ router }: { router: ReturnType<typeof createMemoryRouter> }) {
  useSessionRestore()
  return <RouterProvider router={router} />
}

function renderApp(initialPath = '/login') {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  const memoryRouter = createMemoryRouter(routes, {
    initialEntries: [initialPath],
  })

  const renderResult = render(
    <QueryClientProvider client={testQueryClient}>
      <TestAppContent router={memoryRouter} />
    </QueryClientProvider>
  )

  return {
    ...renderResult,
    queryClient: testQueryClient,
    router: memoryRouter,
  }
}

describe('Admin Login Redirect & Page Refresh Authentication Persistence (10 Tests)', () => {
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

  // Test 1: Successful login updates authentication state and redirects to the admin dashboard
  it('1. successful login updates authentication state and redirects to the admin dashboard', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'valid_login_token_100',
            expiresIn: 900,
            admin: {
              id: 'adm_login_001',
              email: 'superadmin@hired.com',
              name: 'Super Admin',
              isSuperAdmin: true,
            },
          },
        })
      })
    )

    renderApp('/login')
    simulatedTime += 2000

    await user.type(screen.getByLabelText(/email address/i), 'superadmin@hired.com')
    await user.type(screen.getByLabelText(/^password$/i), 'SuperAdminSecret@123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    })

    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('valid_login_token_100')
    expect(useAuthStore.getState().admin?.email).toBe('superadmin@hired.com')

    // Access token and minimal profile are persisted in localStorage
    expect(window.localStorage.getItem(ACCESS_TOKEN_KEY)).toBe('valid_login_token_100')
    expect(window.localStorage.getItem(ADMIN_STORAGE_KEY)).toContain('superadmin@hired.com')
    expect(window.localStorage.getItem('refreshToken')).toBeNull()
    expect(window.sessionStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
    expect(window.localStorage.getItem(EXPLICIT_LOGOUT_KEY)).toBeNull()
  })

  // Test 2: Failed login displays an error and does not navigate to protected routes
  it('2. failed login displays an error and does not navigate to protected routes', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    let refreshInvoked = false
    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        return HttpResponse.json(
          {
            success: false,
            statusCode: 401,
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'Invalid email or password.',
            },
          },
          { status: 401 }
        )
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshInvoked = true
        return HttpResponse.json({ status: 'success' })
      })
    )

    renderApp('/login')
    simulatedTime += 2000

    await user.type(screen.getByLabelText(/email address/i), 'admin@hired.com')
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass@999')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByText('Invalid email or password.')).toBeInTheDocument()
    })

    expect(refreshInvoked).toBe(false)
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Dashboard' })).not.toBeInTheDocument()
  })

  // Test 3: Refreshing a dashboard page with a valid access token preserves the session without an unnecessary refresh request
  it('3. refreshing a dashboard page with a valid access token preserves the session without an unnecessary refresh request', async () => {
    // Seed valid persisted token with future expiry (+900 seconds)
    window.localStorage.setItem(ACCESS_TOKEN_KEY, 'unexpired_valid_token_333')
    window.localStorage.setItem(TOKEN_EXPIRY_KEY, String(simulatedTime + 900000))
    window.localStorage.setItem(
      ADMIN_STORAGE_KEY,
      JSON.stringify({
        id: 'adm_valid',
        email: 'valid@hired.com',
        name: 'Valid Admin',
        isSuperAdmin: false,
      })
    )
    window.localStorage.setItem(SESSION_ACTIVE_KEY, 'true')
    rehydrateAuthStore()

    let refreshEndpointCalled = false
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshEndpointCalled = true
        return HttpResponse.json({ status: 'success' })
      })
    )

    // Render directly on a protected dashboard page: /companies
    renderApp('/companies')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Companies' })).toBeInTheDocument()
    })

    // Session is active with original token, and refresh was NOT called
    expect(refreshEndpointCalled).toBe(false)
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('unexpired_valid_token_333')
  })

  // Test 4: Refreshing a page with an expired access token invokes refresh when the session is eligible for renewal
  it('4. refreshing a page with an expired access token invokes refresh when the session is eligible for renewal', async () => {
    // Seed expired token (-60 seconds in the past)
    window.localStorage.setItem(ACCESS_TOKEN_KEY, 'expired_token_444')
    window.localStorage.setItem(TOKEN_EXPIRY_KEY, String(simulatedTime - 60000))
    window.localStorage.setItem(
      ADMIN_STORAGE_KEY,
      JSON.stringify({
        id: 'adm_renew',
        email: 'renew@hired.com',
        name: 'Renew Admin',
        isSuperAdmin: false,
      })
    )
    window.localStorage.setItem(SESSION_ACTIVE_KEY, 'true')
    rehydrateAuthStore()

    let refreshCalled = false
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalled = true
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'new_renewed_token_555',
            expiresIn: 900,
            admin: {
              id: 'adm_renew',
              email: 'renew@hired.com',
              name: 'Renew Admin',
              isSuperAdmin: false,
            },
          },
        })
      })
    )

    renderApp('/orders')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Orders Inbox' })).toBeInTheDocument()
    })

    expect(refreshCalled).toBe(true)
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('new_renewed_token_555')
  })

  // Test 5: Successful refresh restores the session and preserves the current URL
  it('5. successful refresh restores the session and preserves the current URL', async () => {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, 'expired_token_555')
    window.localStorage.setItem(TOKEN_EXPIRY_KEY, String(simulatedTime - 60000))
    window.localStorage.setItem(
      ADMIN_STORAGE_KEY,
      JSON.stringify({ id: 'adm_trips', email: 'trips@hired.com', name: 'Trips Admin', isSuperAdmin: false })
    )
    window.localStorage.setItem(SESSION_ACTIVE_KEY, 'true')
    rehydrateAuthStore()

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'refreshed_trips_token',
            expiresIn: 900,
            admin: { id: 'adm_trips', email: 'trips@hired.com', name: 'Trips Admin', isSuperAdmin: false },
          },
        })
      })
    )

    const { router } = renderApp('/trips')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /trips management/i })).toBeInTheDocument()
    })

    // Preserved the current URL and didn't redirect to /login or /dashboard
    expect(router.state.location.pathname).toBe('/trips')
    expect(useAuthStore.getState().status).toBe('authenticated')
  })

  // Test 6: Failed refresh redirects to login only after the session cannot be restored
  it('6. failed refresh redirects to login only after the session cannot be restored', async () => {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, 'expired_token_666')
    window.localStorage.setItem(TOKEN_EXPIRY_KEY, String(simulatedTime - 60000))
    window.localStorage.setItem(SESSION_ACTIVE_KEY, 'true')
    rehydrateAuthStore()

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        return HttpResponse.json(
          { statusCode: 401, error: { code: 'INVALID_REFRESH_TOKEN', message: 'Session expired' } },
          { status: 401 }
        )
      })
    )

    const { router } = renderApp('/reports')

    await waitFor(
      () => {
        expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
      },
      { timeout: 4000 }
    )

    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toContain('from=%2Freports')
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  // Test 7: Protected routes wait for authentication initialization before redirecting
  it('7. protected routes wait for authentication initialization before redirecting', async () => {
    window.localStorage.setItem(SESSION_ACTIVE_KEY, 'true')
    window.localStorage.setItem(
      ADMIN_STORAGE_KEY,
      JSON.stringify({ id: 'adm_wait', email: 'wait@hired.com', name: 'Wait Admin', isSuperAdmin: false })
    )
    rehydrateAuthStore()

    let resolveRefresh!: (val: unknown) => void
    const pendingRefreshPromise = new Promise((resolve) => {
      resolveRefresh = resolve
    })

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, async () => {
        await pendingRefreshPromise
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'token_after_wait',
            expiresIn: 900,
            admin: { id: 'adm_wait', email: 'wait@hired.com', name: 'Wait Admin', isSuperAdmin: false },
          },
        })
      })
    )

    renderApp('/drivers')

    // While refresh is pending, it shows loading and DOES NOT redirect to /login
    expect(screen.getByText('Authenticating session...')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: 'Admin Sign In' })).not.toBeInTheDocument()

    // Resolve refresh
    resolveRefresh?.(true)

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Driver Fleet Directory' })).toBeInTheDocument()
    })

    expect(useAuthStore.getState().status).toBe('authenticated')
  })

  // Test 8: Multiple protected API requests do not cause duplicate refresh operations
  it('8. multiple protected API requests do not cause duplicate refresh operations', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'stale_token_concurrency',
      expiresIn: 900,
      admin: { id: 'adm_multi', email: 'multi@hired.com', name: 'Multi Admin', isSuperAdmin: false },
    })

    let refreshCount = 0
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCount++
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'fresh_shared_token_888',
            expiresIn: 900,
            admin: { id: 'adm_multi', email: 'multi@hired.com', name: 'Multi Admin', isSuperAdmin: false },
          },
        })
      }),
      http.get('/api/v1/protected-resource-a', ({ request }) => {
        const auth = request.headers.get('Authorization')
        if (auth !== 'Bearer fresh_shared_token_888') {
          return HttpResponse.json({ status: 'error' }, { status: 401 })
        }
        return HttpResponse.json({ status: 'success', data: 'resA' })
      }),
      http.get('/api/v1/protected-resource-b', ({ request }) => {
        const auth = request.headers.get('Authorization')
        if (auth !== 'Bearer fresh_shared_token_888') {
          return HttpResponse.json({ status: 'error' }, { status: 401 })
        }
        return HttpResponse.json({ status: 'success', data: 'resB' })
      }),
      http.get('/api/v1/protected-resource-c', ({ request }) => {
        const auth = request.headers.get('Authorization')
        if (auth !== 'Bearer fresh_shared_token_888') {
          return HttpResponse.json({ status: 'error' }, { status: 401 })
        }
        return HttpResponse.json({ status: 'success', data: 'resC' })
      })
    )

    const [a, b, c] = await Promise.all([
      httpClient.get('/api/v1/protected-resource-a'),
      httpClient.get('/api/v1/protected-resource-b'),
      httpClient.get('/api/v1/protected-resource-c'),
    ])

    expect(a.data.data).toBe('resA')
    expect(b.data.data).toBe('resB')
    expect(c.data.data).toBe('resC')
    expect(refreshCount).toBe(1)
  })

  // Test 9: Logout prevents stale refresh responses from restoring authentication
  it('9. logout prevents stale refresh responses from restoring authentication', async () => {
    persistToken('pre_logout_token', 900)

    server.use(
      http.get(AUTH_ENDPOINTS.ME, () => {
        // Pre-logout token is expired/invalid, sending flow to refresh
        return HttpResponse.json({ status: 'error', code: 'UNAUTHORIZED' }, { status: 401 })
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, async () => {
        // While refresh is pending in flight, user signs out
        useAuthStore.getState().clearSession()
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'zombie_token_post_logout',
            expiresIn: 900,
            admin: { id: 'adm_zombie', email: 'zombie@hired.com', name: 'Zombie', isSuperAdmin: false },
          },
        })
      })
    )

    try {
      await restoreSessionOnce({ force: true })
    } catch {
      // Expected logout rejection
    }

    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(window.localStorage.getItem(ACCESS_TOKEN_KEY)).toBeNull()
  })

  // Test 10: The /me endpoint correctly synchronizes admin details when used for session verification
  it('10. the /me endpoint correctly synchronizes admin details when used for session verification', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'token_to_verify',
      expiresIn: 900,
      admin: {
        id: 'adm_old',
        email: 'original@hired.com',
        name: 'Original Name',
        isSuperAdmin: false,
      },
    })

    server.use(
      http.get(AUTH_ENDPOINTS.ME, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            id: 'adm_old',
            email: 'original@hired.com',
            name: 'Updated Name Through /me',
            isSuperAdmin: true,
          },
        })
      })
    )

    await restoreSessionOnce()

    expect(useAuthStore.getState().admin?.name).toBe('Updated Name Through /me')
    expect(useAuthStore.getState().admin?.isSuperAdmin).toBe(true)
  })

  // Test 11: When candidate token returns 401 from /me, refresh is invoked and verifies new token via /me
  it('11. when /me rejects candidate token with 401, refresh is called and verifies new token via /me', async () => {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, 'valid_live_token_777')
    window.localStorage.setItem(TOKEN_EXPIRY_KEY, String(simulatedTime + 900000))
    window.localStorage.setItem(
      ADMIN_STORAGE_KEY,
      JSON.stringify({
        id: 'adm_live',
        email: 'admin@hired.com',
        name: 'Live Admin',
        isSuperAdmin: true,
      })
    )
    window.localStorage.setItem(SESSION_ACTIVE_KEY, 'true')
    rehydrateAuthStore()

    let refreshCalled = false
    server.use(
      http.get(AUTH_ENDPOINTS.ME, ({ request }) => {
        const auth = request.headers.get('Authorization')
        if (auth === 'Bearer valid_live_token_777') {
          return HttpResponse.json(
            {
              success: false,
              statusCode: 401,
              error: { code: 'UNAUTHORIZED', message: 'Unauthorized access.' },
            },
            { status: 401 }
          )
        }
        if (auth === 'Bearer new_refreshed_token_888') {
          return HttpResponse.json({
            status: 'success',
            data: {
              id: 'adm_live',
              email: 'admin@hired.com',
              name: 'Live Admin Verified',
              isSuperAdmin: true,
            },
          })
        }
        return HttpResponse.json({ status: 'error' }, { status: 401 })
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalled = true
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'new_refreshed_token_888',
            expiresIn: 900,
          },
        })
      })
    )

    renderApp('/companies')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Companies' })).toBeInTheDocument()
    })

    expect(refreshCalled).toBe(true)
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('new_refreshed_token_888')
    expect(window.localStorage.getItem(ACCESS_TOKEN_KEY)).toBe('new_refreshed_token_888')
  })

  // Test 12: Missing access token in browser storage with valid refresh cookie seamlessly restores session via HttpOnly cookie
  it('12. page refresh on protected route with zero tokens in browser storage seamlessly restores session via HttpOnly cookie', async () => {
    // 1. Admin was previously authenticated, but localStorage access token was cleared
    window.localStorage.clear()
    setSessionActive(true)

    // 2. Simulate browser page refresh (F5): in-memory Zustand store wiped completely
    useAuthStore.setState({
      accessToken: null,
      admin: null,
      status: 'unauthenticated',
      sessionExpired: false,
      sessionExpiredWarning: false,
    })
    resetRestorePromise()
    rehydrateAuthStore()

    // Status is checking because of active session indicator
    expect(useAuthStore.getState().status).toBe('checking')
    expect(useAuthStore.getState().accessToken).toBeNull()

    let refreshCalled = false
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalled = true
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'token_restored_via_cookie_999',
            expiresIn: 900,
            admin: {
              id: 'adm_refresh_test',
              email: 'admin.refresh@hired.com',
              name: 'Refresh Admin',
              isSuperAdmin: true,
            },
          },
        })
      })
    )

    // 3. Render directly on a protected route: /orders
    const { router } = renderApp('/orders')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Orders Inbox' })).toBeInTheDocument()
    })

    // 4. Assertions: stayed on /orders, did NOT redirect to /login, authenticated with new token
    expect(router.state.location.pathname).toBe('/orders')
    expect(refreshCalled).toBe(true)
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('token_restored_via_cookie_999')
    expect(useAuthStore.getState().admin?.email).toBe('admin.refresh@hired.com')
    expect(screen.queryByRole('heading', { level: 1, name: 'Admin Sign In' })).not.toBeInTheDocument()
  })
})

