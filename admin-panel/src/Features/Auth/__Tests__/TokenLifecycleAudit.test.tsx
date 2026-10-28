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
import { httpClient, executeSilentRefresh } from '@/Lib/Http/Client'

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

describe('Token Lifecycle & Interceptor Audit Suite (Tests A to I)', () => {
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

  it('Test A: Successful login issues access token, updates store, and navigates to dashboard', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'test_access_token_aaa',
            expiresIn: 900,
            admin: {
              id: 'adm_test_001',
              email: 'admin.a@hired.com',
              name: 'Admin A',
              isSuperAdmin: true,
            },
          },
        })
      })
    )

    renderApp('/login')
    simulatedTime += 2000

    await user.type(screen.getByLabelText(/email address/i), 'admin.a@hired.com')
    await user.type(screen.getByLabelText(/^password$/i), 'AdminPassword@123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    })

    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('test_access_token_aaa')
    expect(useAuthStore.getState().admin?.email).toBe('admin.a@hired.com')

    // Access token and minimal profile metadata are persisted in localStorage
    expect(window.localStorage.getItem('hired_access_token')).toBe('test_access_token_aaa')
    expect(window.localStorage.getItem('hired_admin_user')).toContain('admin.a@hired.com')
    // Refresh token is NEVER in client storage (OWASP ASVS compliant)
    expect(window.localStorage.getItem('refreshToken')).toBeNull()
    expect(window.localStorage.getItem('refresh_token')).toBeNull()
  })

  it('Test B: Failed login with 401 invalid credentials does not call refresh and keeps user on login', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    let refreshCalled = false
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
        refreshCalled = true
        return HttpResponse.json({ status: 'success' })
      })
    )

    renderApp('/login')
    simulatedTime += 2000

    await user.type(screen.getByLabelText(/email address/i), 'wrong@hired.com')
    await user.type(screen.getByLabelText(/^password$/i), 'BadPassword@123')
    await user.click(screen.getByRole('button', { name: /sign in/i }))

    await waitFor(() => {
      expect(screen.getByText('Invalid email or password.')).toBeInTheDocument()
    })

    expect(refreshCalled).toBe(false)
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
  })

  it('Test C: Expired access token triggers refresh and retries original request once with new token', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'expired_token_c',
      expiresIn: 900,
      admin: { id: 'adm_c', email: 'admin.c@hired.com', name: 'Admin C', isSuperAdmin: false },
    })

    let initialRequestReceivedToken = ''
    let retriedRequestReceivedToken = ''
    let attempt = 0

    server.use(
      http.get('/api/v1/protected-data-c', ({ request }) => {
        attempt++
        const authHeader = request.headers.get('Authorization')
        if (attempt === 1) {
          initialRequestReceivedToken = authHeader || ''
          return HttpResponse.json({ statusCode: 401, message: 'Token expired' }, { status: 401 })
        }
        retriedRequestReceivedToken = authHeader || ''
        return HttpResponse.json({ status: 'success', data: { payload: 'secure_data_c' } })
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'refreshed_token_c',
            expiresIn: 900,
          },
        })
      })
    )

    const response = await httpClient.get('/api/v1/protected-data-c')
    expect(response.data.data.payload).toBe('secure_data_c')
    expect(attempt).toBe(2)
    expect(initialRequestReceivedToken).toBe('Bearer expired_token_c')
    expect(retriedRequestReceivedToken).toBe('Bearer refreshed_token_c')
    expect(useAuthStore.getState().accessToken).toBe('refreshed_token_c')
  })

  it('Test D: Concurrent expired requests perform only one refresh and all resume with new token', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'expired_token_d',
      expiresIn: 900,
      admin: { id: 'adm_d', email: 'admin.d@hired.com', name: 'Admin D', isSuperAdmin: false },
    })

    let refreshCallCount = 0
    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, async () => {
        refreshCallCount++
        await new Promise((r) => setTimeout(r, 50))
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'refreshed_token_d',
            expiresIn: 900,
          },
        })
      }),
      http.get('/api/v1/concurrent-1', ({ request }) => {
        const auth = request.headers.get('Authorization')
        if (auth === 'Bearer expired_token_d') {
          return HttpResponse.json({ statusCode: 401 }, { status: 401 })
        }
        return HttpResponse.json({ ok: 1 })
      }),
      http.get('/api/v1/concurrent-2', ({ request }) => {
        const auth = request.headers.get('Authorization')
        if (auth === 'Bearer expired_token_d') {
          return HttpResponse.json({ statusCode: 401 }, { status: 401 })
        }
        return HttpResponse.json({ ok: 2 })
      }),
      http.get('/api/v1/concurrent-3', ({ request }) => {
        const auth = request.headers.get('Authorization')
        if (auth === 'Bearer expired_token_d') {
          return HttpResponse.json({ statusCode: 401 }, { status: 401 })
        }
        return HttpResponse.json({ ok: 3 })
      })
    )

    const [res1, res2, res3] = await Promise.all([
      httpClient.get('/api/v1/concurrent-1'),
      httpClient.get('/api/v1/concurrent-2'),
      httpClient.get('/api/v1/concurrent-3'),
    ])

    expect(refreshCallCount).toBe(1)
    expect(res1.data.ok).toBe(1)
    expect(res2.data.ok).toBe(2)
    expect(res3.data.ok).toBe(3)
    expect(useAuthStore.getState().accessToken).toBe('refreshed_token_d')
  })

  it('Test E: Invalid refresh session (401/403) clears auth state and rejects pending requests without infinite loop', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'expired_token_e',
      expiresIn: 900,
      admin: { id: 'adm_e', email: 'admin.e@hired.com', name: 'Admin E', isSuperAdmin: false },
    })

    let refreshAttempts = 0
    server.use(
      http.get('/api/v1/protected-data-e', () => {
        return HttpResponse.json({ statusCode: 401 }, { status: 401 })
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshAttempts++
        return HttpResponse.json(
          { statusCode: 401, message: 'Refresh token revoked' },
          { status: 401 }
        )
      })
    )

    let caughtError: unknown = null
    try {
      await httpClient.get('/api/v1/protected-data-e')
    } catch (err) {
      caughtError = err
    }

    expect(caughtError).not.toBeNull()
    expect(refreshAttempts).toBe(1)
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().sessionExpired).toBe(true)
  })

  it('Test F: Temporary refresh network failure rejects request without wiping valid stored session', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'active_token_f',
      expiresIn: 900,
      admin: { id: 'adm_f', email: 'admin.f@hired.com', name: 'Admin F', isSuperAdmin: false },
    })

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        // Network failure
        return HttpResponse.error()
      })
    )

    let caughtError: unknown = null
    try {
      await executeSilentRefresh()
    } catch (err) {
      caughtError = err
    }

    expect(caughtError).not.toBeNull()
    // Session must NOT be cleared on transient network error
    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('active_token_f')
    expect(useAuthStore.getState().sessionExpired).toBe(false)
  })

  it('Test G: Browser refresh restores valid session via refresh and me without exposing protected content premature', async () => {
    useAuthStore.getState().setStatus('checking')

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'session_restored_g',
            expiresIn: 900,
          },
        })
      }),
      http.get(AUTH_ENDPOINTS.ME, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            id: 'adm_g',
            email: 'admin.g@hired.com',
            name: 'Admin G',
            isSuperAdmin: false,
          },
        })
      })
    )

    await restoreSessionOnce()

    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(useAuthStore.getState().accessToken).toBe('session_restored_g')
    expect(useAuthStore.getState().admin?.email).toBe('admin.g@hired.com')
  })

  it('Test H: Logout during refresh aborts session restoration and keeps local state unauthenticated', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'token_h_initial',
      expiresIn: 900,
      admin: { id: 'adm_h', email: 'admin.h@hired.com', name: 'Admin H', isSuperAdmin: false },
    })

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, async () => {
        // While refresh is in flight, logout happens
        useAuthStore.getState().clearSession()
        return HttpResponse.json({
          status: 'success',
          data: {
            accessToken: 'zombie_token_should_be_dropped',
            expiresIn: 900,
            admin: { id: 'adm_zombie', email: 'zombie@hired.com', name: 'Zombie', isSuperAdmin: false },
          },
        })
      })
    )

    let refreshError: unknown = null
    try {
      await executeSilentRefresh()
    } catch (err) {
      refreshError = err
    }

    expect(refreshError).not.toBeNull()
    // Must remain unauthenticated and zombie token discarded
    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().admin).toBeNull()
  })

  it('Test I: Refresh endpoint itself returning 401 is never recursively retried through interceptor', async () => {
    let refreshCalls = 0

    server.use(
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        refreshCalls++
        return HttpResponse.json(
          { statusCode: 401, message: 'Invalid refresh token' },
          { status: 401 }
        )
      })
    )

    let errorThrown: unknown = null
    try {
      await httpClient.post(AUTH_ENDPOINTS.REFRESH)
    } catch (err) {
      errorThrown = err
    }

    expect(errorThrown).not.toBeNull()
    // Exactly 1 call; interceptor must not recursively retry /refresh
    expect(refreshCalls).toBe(1)
  })
})
