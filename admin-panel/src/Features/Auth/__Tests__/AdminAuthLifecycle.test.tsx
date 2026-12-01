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

describe('Admin Authentication Lifecycle & Route Modernization Suite', () => {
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

  it('1. verifies all four endpoints resolve strictly to /api/v1/staff/auth/...', () => {
    expect(AUTH_ENDPOINTS.LOGIN).toBe('/api/v1/staff/auth/login')
    expect(AUTH_ENDPOINTS.REFRESH).toBe('/api/v1/staff/auth/refresh')
    expect(AUTH_ENDPOINTS.LOGOUT).toBe('/api/v1/staff/auth/logout')
    expect(AUTH_ENDPOINTS.ME).toBe('/api/v1/staff/auth/me')
  })

  it('2. sends login request to POST /api/v1/staff/auth/login and persists state and localStorage', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    let capturedUrl = ''
    let oldRouteCalled = false

    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, async ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'token_admin_login_123',
            expiresIn: 900,
            user: {
              id: 'adm_login_001',
              email: 'admin@hired.com',
              name: 'Ops Admin',
              isSuperAdmin: false,
              role: 'admin',
            },
          },
        })
      }),
      http.post('/api/v1/auth/admin/login', () => {
        oldRouteCalled = true
        return HttpResponse.error()
      })
    )

    renderApp('/login')
    simulatedTime += 2000

    await user.type(screen.getByLabelText(/email address/i), 'admin@hired.com')
    await user.type(screen.getByLabelText(/^password$/i), 'Admin@123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    })

    const parsedUrl = new URL(capturedUrl)
    expect(parsedUrl.pathname).toBe('/api/v1/staff/auth/login')
    expect(oldRouteCalled).toBe(false)

    // Store state
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('token_admin_login_123')
    expect(useAuthStore.getState().admin?.email).toBe('admin@hired.com')

    // Access token and minimal profile metadata are persisted in localStorage
    expect(window.localStorage.getItem('hired_access_token')).toBe('token_admin_login_123')
    expect(window.localStorage.getItem('hired_admin_user')).toContain('admin@hired.com')
    // Refresh token is NEVER in client storage (OWASP ASVS compliant)
    expect(window.localStorage.getItem('refreshToken')).toBeNull()
    expect(window.localStorage.getItem('refresh_token')).toBeNull()
  })

  it('3. rejects 200 OK login response when required auth data or access token is missing', async () => {
    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            // missing accessToken and missing user
          },
        })
      })
    )

    await expect(authApi.login({ email: 'test@hired.com', password: 'Password@123' })).rejects.toThrow(
      'Authentication failed: access token is missing in server response'
    )
  })

  it('4. sends refresh request to POST /api/v1/staff/auth/refresh without Authorization header', async () => {
    let capturedUrl = ''
    let capturedAuthHeader: string | null = null

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, async ({ request }) => {
        capturedUrl = request.url
        capturedAuthHeader = request.headers.get('Authorization')
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'refreshed_access_token_456',
            expiresIn: 900,
            user: {
              id: 'adm_001',
              email: 'admin@hired.com',
              name: 'Ops Admin',
              isSuperAdmin: false,
            },
          },
        })
      })
    )

    const session = await authApi.refresh()
    expect(session.accessToken).toBe('refreshed_access_token_456')

    const parsedUrl = new URL(capturedUrl)
    expect(parsedUrl.pathname).toBe('/api/v1/staff/auth/refresh')
    expect(capturedAuthHeader).toBeNull() // Cookies used for refresh; Authorization header stripped
  })

  it('5. sends logout request to POST /api/v1/staff/auth/logout and clears in-memory and persisted state', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'valid_access_token',
      expiresIn: 900,
      admin: { id: 'adm_001', email: 'admin@hired.com', name: 'Admin', isSuperAdmin: false },
    })

    let logoutUrl = ''
    server.use(
      http.post(AUTH_ENDPOINTS.LOGOUT, async ({ request }) => {
        logoutUrl = request.url
        return HttpResponse.json({ status: 'success', message: 'Logged out successfully' })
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

    const parsed = new URL(logoutUrl)
    expect(parsed.pathname).toBe('/api/v1/staff/auth/logout')
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(typeof window !== 'undefined' ? window.localStorage?.getItem('hired_admin_user') : null).toBeNull()
  })

  it('6. sends getMe request to GET /api/v1/staff/auth/me with Authorization header', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'token_for_me_query',
      expiresIn: 900,
      admin: { id: 'adm_001', email: 'admin@hired.com', name: 'Admin', isSuperAdmin: false },
    })

    let capturedUrl = ''
    let capturedAuth = ''

    server.use(
      http.get(AUTH_ENDPOINTS.ME, async ({ request }) => {
        capturedUrl = request.url
        capturedAuth = request.headers.get('Authorization') || ''
        return HttpResponse.json({
          status: 'success',
          data: {
            user: {
              id: 'adm_001',
              email: 'admin@hired.com',
              name: 'Updated Admin Name',
              isSuperAdmin: true,
              role: 'super_admin',
            },
          },
        })
      })
    )

    const admin = await authApi.getMe()
    const parsed = new URL(capturedUrl)
    expect(parsed.pathname).toBe('/api/v1/staff/auth/me')
    expect(capturedAuth).toBe('Bearer token_for_me_query')
    expect(admin.name).toBe('Updated Admin Name')
    expect(admin.isSuperAdmin).toBe(true)
  })

  it('sends the staff bearer token with the password change request', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'staff_access_token',
      expiresIn: 900,
      admin: { id: 'adm_001', email: 'admin@hired.com', name: 'Admin', isSuperAdmin: false },
    })

    const payload = { currentPassword: 'Current123!', newPassword: 'Updated456!' }
    const received = vi.fn()
    server.use(
      http.post('/api/v1/staff/auth/change-password', async ({ request }) => {
        received(request.headers.get('Authorization'), await request.json())
        return HttpResponse.json({ success: true, message: 'Password changed successfully.', data: null })
      })
    )

    await expect(authApi.changePassword(payload)).resolves.toEqual({ message: 'Password changed successfully.' })
    expect(received).toHaveBeenCalledExactlyOnceWith('Bearer staff_access_token', payload)
  })

  it('7. restores session cleanly via useSessionRestore without exposing refresh token in localStorage', async () => {
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'session_restored_token_999',
            expiresIn: 900,
            user: {
              id: 'adm_restored',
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
    expect(useAuthStore.getState().accessToken).toBe('session_restored_token_999')
    expect(useAuthStore.getState().admin?.email).toBe('restored@hired.com')

    // Confirm refresh token is NOT in localStorage
    expect(typeof window !== 'undefined' ? window.localStorage?.getItem('refreshToken') : null).toBeNull()
    expect(typeof window !== 'undefined' ? window.localStorage?.getItem('refresh_token') : null).toBeNull()
  })

  it('8. retries 401 request once after silent refresh succeeds', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'expired_access_token',
      expiresIn: 900,
      admin: { id: 'adm_001', email: 'admin@hired.com', name: 'Admin', isSuperAdmin: false },
    })

    let attempts = 0
    server.use(
      http.get('/api/v1/protected-data', ({ request }) => {
        attempts++
        const authHeader = request.headers.get('Authorization')
        if (authHeader === 'Bearer renewed_token_777') {
          return HttpResponse.json({ status: 'success', secret: 'accessible' })
        }
        return HttpResponse.json({ status: 'error', code: 'UNAUTHORIZED' }, { status: 401 })
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'renewed_token_777',
            expiresIn: 900,
            user: {
              id: 'adm_001',
              email: 'admin@hired.com',
              name: 'Admin',
              role: 'SUPER_ADMIN',
              regionIds: ['reg-1'],
              canViewPrices: true,
            },
          },
        })
      })
    )

    const res = await httpClient.get('/api/v1/protected-data')
    expect(res.data.secret).toBe('accessible')
    expect(attempts).toBe(2)
    expect(useAuthStore.getState().accessToken).toBe('renewed_token_777')
    expect(useAuthStore.getState().admin?.isSuperAdmin).toBe(true)
    expect(useAuthStore.getState().admin?.regionIds).toEqual(['reg-1'])
    expect(useAuthStore.getState().admin?.canViewPrices).toBe(true)
  })
})
