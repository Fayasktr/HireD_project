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
import { authApi } from '@/Features/Auth/Api/AuthApi'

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

describe('Login Failure Security & Guard Invariant Suite', () => {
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

  it('Scenario 1: Invalid credentials returning 401 displays exact backend error and never enters dashboard', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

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
      })
    )

    renderApp('/login')
    simulatedTime += 2000

    await user.type(screen.getByLabelText(/email address/i), 'operations.admin@seed.hired.local')
    await user.type(screen.getByLabelText(/^password$/i), 'DummySeed@2026')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    // Error must be displayed matching backend message
    await waitFor(() => {
      expect(screen.getByText('Invalid email or password.')).toBeInTheDocument()
    })

    // User must remain on login page, not dashboard
    expect(screen.queryByRole('heading', { level: 1, name: 'Dashboard' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()

    // State must remain unauthenticated
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()

    // No token or admin details persisted
    const stored = typeof window !== 'undefined' ? window.localStorage?.getItem('hired_admin_user') : null
    expect(stored).toBeNull()
  })

  it('Scenario 2: Invalid credentials with stale storage clears stale state and does not authorize dashboard', async () => {
    const user = userEvent.setup()

    // Seed stale data in localStorage and memory
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        'hired_admin_user',
        JSON.stringify({
          id: 'stale_id_999',
          email: 'stale.admin@hired.local',
          name: 'Stale Admin',
          isSuperAdmin: false,
        })
      )
    }

    useAuthStore.getState().setStatus('unauthenticated')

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
      })
    )

    renderApp('/login')
    simulatedTime += 2000

    await user.type(screen.getByLabelText(/email address/i), 'operations.admin@seed.hired.local')
    await user.type(screen.getByLabelText(/^password$/i), 'DummySeed@2026')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByText('Invalid email or password.')).toBeInTheDocument()
    })

    // Stale session must be cleared by onError
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().admin).toBeNull()

    const stored = typeof window !== 'undefined' ? window.localStorage?.getItem('hired_admin_user') : null
    expect(stored).toBeNull()

    // Must still be on login page
    expect(screen.queryByRole('heading', { level: 1, name: 'Dashboard' })).not.toBeInTheDocument()
  })

  it('Scenario 3: Unexpected HTTP 200 response indicating success: false or invalid auth data rejects login', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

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
          { status: 200 }
        )
      })
    )

    renderApp('/login')
    simulatedTime += 2000

    await user.type(screen.getByLabelText(/email address/i), 'admin@hired.com')
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPass@123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByText('Invalid email or password.')).toBeInTheDocument()
    })

    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(screen.queryByRole('heading', { level: 1, name: 'Dashboard' })).not.toBeInTheDocument()
  })

  it('Scenario 4: Successful login updates state, persists admin identity, and navigates to dashboard', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        return HttpResponse.json({
          success: true,
          data: {
            accessToken: 'valid_access_token_123',
            expiresIn: 900,
            admin: {
              id: 'adm_valid_001',
              email: 'valid.admin@hired.com',
              name: 'Valid Admin',
              isSuperAdmin: true,
            },
          },
        })
      })
    )

    renderApp('/login')
    simulatedTime += 2000

    await user.type(screen.getByLabelText(/email address/i), 'valid.admin@hired.com')
    await user.type(screen.getByLabelText(/^password$/i), 'ValidPass@123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    })

    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('valid_access_token_123')
    expect(useAuthStore.getState().admin?.email).toBe('valid.admin@hired.com')

    // Access token and minimal profile metadata are persisted in localStorage
    expect(window.localStorage.getItem('hired_access_token')).toBe('valid_access_token_123')
    expect(window.localStorage.getItem('hired_admin_user')).toContain('valid.admin@hired.com')
    // Refresh token is NEVER in client storage (OWASP ASVS compliant)
    expect(window.localStorage.getItem('refreshToken')).toBeNull()
    expect(window.localStorage.getItem('refresh_token')).toBeNull()
  })

  it('Scenario 5: Direct navigation to protected dashboard route without valid session redirects to login', async () => {
    useAuthStore.getState().setStatus('unauthenticated')

    renderApp('/dashboard')

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    })

    expect(screen.queryByRole('heading', { level: 1, name: 'Dashboard' })).not.toBeInTheDocument()
  })

  it('Scenario 6: 401 on login endpoint is not routed through silent refresh interceptor', async () => {
    let refreshCalls = 0

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({
          status: 'success',
          data: { accessToken: 'should_not_be_called', expiresIn: 900 },
        })
      })
    )

    let errorThrown = false
    try {
      await authApi.login({ email: 'unknown@hired.com', password: 'bad' })
    } catch {
      errorThrown = true
    }

    expect(errorThrown).toBe(true)
    expect(refreshCalls).toBe(0)
  })

  it('Scenario 7: Valid session restoration via refresh and getMe restores session cleanly', async () => {
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'session_restored_access_token_777',
            expiresIn: 900,
            admin: {
              id: 'adm_restored_001',
              email: 'restored@hired.com',
              name: 'Restored Admin',
              isSuperAdmin: false,
            },
          },
        })
      })
    )

    await restoreSessionOnce()

    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('session_restored_access_token_777')
    expect(useAuthStore.getState().admin?.email).toBe('restored@hired.com')
  })
})
