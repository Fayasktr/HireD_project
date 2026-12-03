import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetRestorePromise, restoreSessionOnce } from '@/Features/Auth/Hooks/UseSessionRestore'
import { AUTH_ENDPOINTS } from '@/Features/Auth/Api/Endpoints'
import { httpClient } from '@/Lib/Http/Client'
import { RequireSuperAdmin } from '@/Features/Auth/Guards/RequireSuperAdmin'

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
      <RouterProvider router={memoryRouter} />
    </QueryClientProvider>
  )

  return {
    ...renderResult,
    queryClient: testQueryClient,
    router: memoryRouter,
  }
}

describe('Admin Authentication System - Automated Test Suite', () => {
  let simulatedTime = 1700000000000
  let dateNowSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    useAuthStore.getState().clearSession()
    useAuthStore.getState().setSessionExpired(false)
    resetRestorePromise()

    simulatedTime = 1700000000000
    dateNowSpy = vi.spyOn(Date, 'now').mockImplementation(() => simulatedTime)
  })

  afterEach(() => {
    dateNowSpy.mockRestore()
  })

  const getEmailInput = () => screen.getByLabelText(/email address/i)
  const getPasswordInput = () => screen.getByLabelText(/^password$/i)
  const getSubmitButton = () => screen.getByRole('button', { name: /sign in/i })

  // 1. Valid login transitions auth status to "authenticated", navigates to LANDING_ROUTE, sets the access token in memory.
  it('1. valid login transitions auth status to authenticated, navigates to LANDING_ROUTE, sets access token in memory', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    renderApp('/login')

    // Advance time past time-trap (1500ms)
    simulatedTime += 2000

    await user.type(getEmailInput(), 'Admin@Hired.com')
    await user.type(getPasswordInput(), 'Admin@123')
    await user.click(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    })

    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('mock_access_token_admin')
    expect(useAuthStore.getState().admin?.email).toBe('admin@hired.com')
  })

  // 2. Invalid credentials shows error, retains email, clears password, focuses password input.
  it('2. invalid credentials shows error, retains email, clears password, focuses password input', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    renderApp('/login')

    simulatedTime += 2000

    await user.type(getEmailInput(), 'admin@hired.com')
    await user.type(getPasswordInput(), 'WrongPassword123')
    await user.click(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByText('Incorrect email or password.')).toBeInTheDocument()
    })

    expect(getEmailInput()).toHaveValue('admin@hired.com')
    expect(getPasswordInput()).toHaveValue('')
    expect(getPasswordInput()).toHaveFocus()
  })

  // 3. Inactive account shows specific "account inactive" message.
  it('3. inactive account shows specific account inactive message', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    renderApp('/login')

    simulatedTime += 2000

    await user.type(getEmailInput(), 'inactive@hired.com')
    await user.type(getPasswordInput(), 'Admin@123')
    await user.click(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByText('This account has been deactivated. Contact your administrator.')).toBeInTheDocument()
    })
  })

  // 4. Rate limited shows minutes remaining.
  it('4. rate limited shows minutes remaining', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    renderApp('/login')

    simulatedTime += 2000

    await user.type(getEmailInput(), 'locked@hired.com')
    await user.type(getPasswordInput(), 'Admin@123')
    await user.click(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByText('Too many failed attempts. Please try again in 15 minutes.')).toBeInTheDocument()
    })
  })

  // 5. Honeypot filled silently fails: shows generic error, never calls API.
  it('5. honeypot filled silently fails: shows generic error, never calls API', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    let apiCalled = false
    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        apiCalled = true
        return HttpResponse.json({ status: 'success' })
      })
    )

    renderApp('/login')

    simulatedTime += 2000

    await user.type(screen.getByLabelText(/company website/i), 'https://bot-spammer.com')
    await user.type(getEmailInput(), 'admin@hired.com')
    await user.type(getPasswordInput(), 'Admin@123')
    await user.click(getSubmitButton())

    await waitFor(
      () => {
        expect(screen.getByText('Incorrect email or password.')).toBeInTheDocument()
      },
      { timeout: 3000 }
    )

    expect(apiCalled).toBe(false)
  })

  // 6. Form submitted too fast (<1.5s) silently fails: shows generic error, never calls API.
  it('6. form submitted too fast (<1.5s) silently fails: shows generic error, never calls API', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    let apiCalled = false
    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        apiCalled = true
        return HttpResponse.json({ status: 'success' })
      })
    )

    renderApp('/login')

    // Submitting immediately without advancing simulated time (< 1500ms)
    await user.type(getEmailInput(), 'admin@hired.com')
    await user.type(getPasswordInput(), 'Admin@123')
    await user.click(getSubmitButton())

    await waitFor(
      () => {
        expect(screen.getByText('Incorrect email or password.')).toBeInTheDocument()
      },
      { timeout: 3000 }
    )

    expect(apiCalled).toBe(false)
  })

  // 7. Redirect param from preserved and navigated to after login.
  it('7. redirect param from preserved and navigated to after login', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    renderApp('/orders')

    // Protected route redirects to /login?from=%2Forders
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    })

    simulatedTime += 2000

    await user.type(getEmailInput(), 'admin@hired.com')
    await user.type(getPasswordInput(), 'Admin@123')
    await user.click(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Company Orders' })).toBeInTheDocument()
    })
  })

  // 8. Malicious redirect param (//evil.com, https://evil.com) rejected; goes to LANDING_ROUTE instead.
  it('8. malicious redirect param rejected; goes to LANDING_ROUTE instead', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    const { router } = renderApp('/login?from=//evil.com')

    simulatedTime += 2000

    await user.type(getEmailInput(), 'admin@hired.com')
    await user.type(getPasswordInput(), 'Admin@123')
    await user.click(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    })

    expect(router.state.location.pathname).toBe('/dashboard')
  })

  // 9. Protected route redirects unauthenticated user to /login with ?from preserved.
  it('9. protected route redirects unauthenticated user to /login with ?from preserved', async () => {
    useAuthStore.getState().setStatus('unauthenticated')

    const { router } = renderApp('/orders')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    })

    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toContain('from=%2Forders')
  })

  // 10. /login redirects already-authenticated user to LANDING_ROUTE.
  it('10. /login redirects already-authenticated user to LANDING_ROUTE', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'valid_access_token',
      expiresIn: 900,
      admin: { id: 'admin-1', email: 'admin@hired.com', name: 'Operations Admin', isSuperAdmin: false },
    })

    renderApp('/login')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    })
  })

  // 11. App shell shows admin name and sign out button.
  it('11. app shell shows admin name and sign out button', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'valid_access_token',
      expiresIn: 900,
      admin: { id: 'admin-1', email: 'admin@hired.com', name: 'Operations Admin', isSuperAdmin: false },
    })

    renderApp('/dashboard')

    expect(screen.getByText('Operations Admin')).toBeInTheDocument()

    const accountBtn = screen.getByRole('button', { name: /account menu/i })
    await user.click(accountBtn)

    expect(screen.getByText('admin@hired.com')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument()
  })

  // 12. Sign out clears session, cancels queries, calls logout API, navigates to /login.
  it('12. sign out clears session, cancels queries, calls logout API, navigates to /login', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'valid_access_token',
      expiresIn: 900,
      admin: { id: 'admin-1', email: 'admin@hired.com', name: 'Operations Admin', isSuperAdmin: false },
    })

    let logoutCalled = false
    server.use(
      http.post(AUTH_ENDPOINTS.LOGOUT, () => {
        logoutCalled = true
        return HttpResponse.json({ status: 'success' })
      })
    )

    const { queryClient } = renderApp('/dashboard')

    const accountBtn = screen.getByRole('button', { name: /account menu/i })
    await user.click(accountBtn)
    const signOutBtn = screen.getByRole('button', { name: /^sign out$/i })
    await user.click(signOutBtn)
    const confirmBtn = screen.getByRole('button', { name: /confirm sign out/i })
    await user.click(confirmBtn)

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    })

    expect(logoutCalled).toBe(true)
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(queryClient.getQueryCache().getAll().length).toBe(0)
  })

  // 13. Sign out failure still cleans up locally and navigates to /login.
  it('13. sign out failure still cleans up locally and navigates to /login', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'valid_access_token',
      expiresIn: 900,
      admin: { id: 'admin-1', email: 'admin@hired.com', name: 'Operations Admin', isSuperAdmin: false },
    })

    server.use(
      http.post(AUTH_ENDPOINTS.LOGOUT, () => {
        return HttpResponse.error()
      })
    )

    renderApp('/dashboard')

    const accountBtn = screen.getByRole('button', { name: /account menu/i })
    await user.click(accountBtn)
    const signOutBtn = screen.getByRole('button', { name: /^sign out$/i })
    await user.click(signOutBtn)
    const confirmBtn = screen.getByRole('button', { name: /confirm sign out/i })
    await user.click(confirmBtn)

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    })

    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  // 14. Session expired banner shown on /login when arriving from an expired session, cleared on user typing.
  it('14. session expired banner shown on /login when arriving from expired session, cleared on user typing', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')
    useAuthStore.getState().setSessionExpired(true)

    renderApp('/login')

    expect(screen.getByText('Your session expired. Please sign in again.')).toBeInTheDocument()

    // Type into email input
    await user.type(getEmailInput(), 'a')

    expect(screen.queryByText('Your session expired. Please sign in again.')).not.toBeInTheDocument()
    expect(useAuthStore.getState().sessionExpired).toBe(false)
  })

  // 15. 401 on data request triggers silent refresh and retries the original request once.
  it('15. 401 on data request triggers silent refresh and retries original request once', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'stale_token_123',
      expiresIn: 900,
      admin: { id: 'admin-1', email: 'admin@hired.com', name: 'Operations Admin', isSuperAdmin: false },
    })

    let refreshCalled = false
    let attemptCount = 0

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalled = true
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'fresh_refreshed_token',
            expiresIn: 900,
            user: { id: 'admin-1', email: 'admin@hired.com', name: 'Operations Admin', isSuperAdmin: false },
          },
        })
      }),
      http.get('/api/test-data', ({ request }) => {
        attemptCount++
        const auth = request.headers.get('Authorization')
        if (auth === 'Bearer fresh_refreshed_token') {
          return HttpResponse.json({ status: 'success', data: 'protected_data_payload' })
        }
        return HttpResponse.json({ status: 'error', code: 'UNAUTHORIZED' }, { status: 401 })
      })
    )

    const response = await httpClient.get('/api/test-data')

    expect(response.data.data).toBe('protected_data_payload')
    expect(refreshCalled).toBe(true)
    expect(attemptCount).toBe(2)
    expect(useAuthStore.getState().accessToken).toBe('fresh_refreshed_token')
  })

  // Extra: Three concurrent 401s share exactly one refresh call
  it('extra: three concurrent 401s produce exactly one refresh call', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'initial_token',
      expiresIn: 900,
      admin: { id: 'admin-1', email: 'admin@hired.com', name: 'Admin', isSuperAdmin: false },
    })

    let refreshCallCount = 0

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCallCount++
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'shared_refreshed_token',
            expiresIn: 900,
            user: { id: 'admin-1', email: 'admin@hired.com', name: 'Admin', isSuperAdmin: false },
          },
        })
      }),
      http.get('/api/concurrent-test', ({ request }) => {
        const auth = request.headers.get('Authorization')
        if (auth === 'Bearer shared_refreshed_token') {
          return HttpResponse.json({ status: 'success', data: 'ok' })
        }
        return HttpResponse.json({ status: 'error', code: 'UNAUTHORIZED' }, { status: 401 })
      })
    )

    const [res1, res2, res3] = await Promise.all([
      httpClient.get('/api/concurrent-test'),
      httpClient.get('/api/concurrent-test'),
      httpClient.get('/api/concurrent-test'),
    ])

    expect(res1.data.data).toBe('ok')
    expect(res2.data.data).toBe('ok')
    expect(res3.data.data).toBe('ok')
    expect(refreshCallCount).toBe(1)
  })

  // Extra: Session restore on load
  it('extra: session restore on load restores session on success and clears on failure', async () => {
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'restored_token_xyz',
            expiresIn: 900,
            user: { id: 'admin-1', email: 'admin@hired.com', name: 'Admin User', isSuperAdmin: false },
          },
        })
      })
    )

    await restoreSessionOnce()
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('restored_token_xyz')

    resetRestorePromise()
    useAuthStore.getState().clearSession()
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        return HttpResponse.json({ status: 'error', code: 'UNAUTHORIZED' }, { status: 401 })
      })
    )

    await restoreSessionOnce()
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  // Extra: RequireSuperAdmin guard
  it('extra: RequireSuperAdmin redirects regular admin and renders for super admin', async () => {
    const superAdminRoutes = [
      {
        element: <RequireSuperAdmin />,
        children: [
          {
            path: '/super-only',
            element: <div>Super Secret Area</div>,
          },
        ],
      },
      ...routes,
    ]

    const queryClient = new QueryClient()

    // Regular Admin
    useAuthStore.getState().setSession({
      accessToken: 'token',
      expiresIn: 900,
      admin: { id: 'admin-1', email: 'admin@hired.com', name: 'Normal Admin', isSuperAdmin: false },
    })

    const router1 = createMemoryRouter(superAdminRoutes, { initialEntries: ['/super-only'] })
    const view1 = render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router1} />
      </QueryClientProvider>
    )

    expect(screen.queryByText('Super Secret Area')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    view1.unmount()

    // Super Admin
    useAuthStore.getState().setSession({
      accessToken: 'token',
      expiresIn: 900,
      admin: { id: 'admin-2', email: 'super@hired.com', name: 'Super Admin', isSuperAdmin: true },
    })

    const router2 = createMemoryRouter(superAdminRoutes, { initialEntries: ['/super-only'] })
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router2} />
      </QueryClientProvider>
    )

    expect(screen.getByText('Super Secret Area')).toBeInTheDocument()
  })

  // Extra: Access token and minimal profile persisted, refresh token strictly forbidden in storage
  it('extra: access token and minimal profile persisted, refresh token never written to browser storage', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    const sessionSetItemSpy = vi.spyOn(sessionStorage, 'setItem')

    renderApp('/login')

    simulatedTime += 2000

    await user.type(getEmailInput(), 'admin@hired.com')
    await user.type(getPasswordInput(), 'Admin@123')
    await user.click(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    })

    // Access token and minimal admin profile metadata are persisted in localStorage
    expect(window.localStorage.getItem('hired_access_token')).toBe('mock_access_token_admin')
    expect(window.localStorage.getItem('hired_admin_user')).toContain('admin@hired.com')

    // Refresh token is NEVER in client storage (OWASP ASVS compliant)
    expect(window.localStorage.getItem('refreshToken')).toBeNull()
    expect(window.localStorage.getItem('refresh_token')).toBeNull()
    expect(window.localStorage.getItem('admin_refresh')).toBeNull()

    // Session storage never contains tokens
    const appSessionCalls = sessionSetItemSpy.mock.calls.filter(([key]) => !key.startsWith('__hired_mock'))
    expect(appSessionCalls.length).toBe(0)

    sessionSetItemSpy.mockRestore()
  })

  // 15. Sign out confirmation modal can be canceled, keeping the admin logged in
  it('canceling sign out in confirmation modal keeps the admin signed in', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'valid_access_token',
      expiresIn: 900,
      admin: { id: 'admin-1', email: 'admin@hired.com', name: 'Operations Admin', isSuperAdmin: false },
    })

    renderApp('/dashboard')

    const accountBtn = screen.getByRole('button', { name: /account menu/i })
    await user.click(accountBtn)

    const signOutBtn = screen.getByRole('button', { name: /^sign out$/i })
    await user.click(signOutBtn)

    expect(screen.getByRole('dialog', { name: /sign out confirmation/i })).toBeInTheDocument()

    const cancelBtn = screen.getByRole('button', { name: /cancel/i })
    await user.click(cancelBtn)

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /sign out confirmation/i })).not.toBeInTheDocument()
    })

    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(screen.getByText('Operations Admin')).toBeInTheDocument()
  })

  // 16. Status 400 displays exact backend message
  it('status 400 displays exact message returned from backend on login failure', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        return HttpResponse.json(
          {
            success: false,
            statusCode: 400,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Password must be at least 8 characters long',
            },
          },
          { status: 400 }
        )
      })
    )

    renderApp('/login')
    simulatedTime += 2000

    await user.type(getEmailInput(), 'admin@hired.com')
    await user.type(getPasswordInput(), 'Admin@123')
    await user.click(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByText('Password must be at least 8 characters long')).toBeInTheDocument()
    })
  })

  // 17. Status 500 displays "Something went wrong"
  it('status 500 displays "Something went wrong" on login failure', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        return HttpResponse.json(
          {
            success: false,
            statusCode: 500,
            error: {
              code: 'INTERNAL_SERVER_ERROR',
              message: 'Database connection failed',
            },
          },
          { status: 500 }
        )
      })
    )

    renderApp('/login')
    simulatedTime += 2000

    await user.type(getEmailInput(), 'admin@hired.com')
    await user.type(getPasswordInput(), 'Admin@123')
    await user.click(getSubmitButton())

    await waitFor(() => {
      expect(screen.getByText('Something went wrong')).toBeInTheDocument()
    })
  })
})
