import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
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

describe('Auth Gaps Verification Suite', () => {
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

  it('empty or invalid email shows inline errors with no API call', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    let loginCalled = false
    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        loginCalled = true
        return HttpResponse.json({ status: 'success' })
      })
    )

    renderApp('/login')

    // 1. Submit completely empty
    await user.click(getSubmitButton())

    expect(screen.getByText('Email is required')).toBeInTheDocument()
    expect(screen.getByText('Password is required')).toBeInTheDocument()
    expect(loginCalled).toBe(false)

    // 2. Submit invalid email format
    await user.type(getEmailInput(), 'not-an-email')
    await user.type(getPasswordInput(), 'SomePassword123!')
    await user.click(getSubmitButton())

    expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument()
    expect(loginCalled).toBe(false)
  })

  it('a network failure on login shows the network message', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setStatus('unauthenticated')

    server.use(
      http.post(AUTH_ENDPOINTS.LOGIN, () => {
        return HttpResponse.error()
      })
    )

    renderApp('/login')

    simulatedTime += 2000

    await user.type(getEmailInput(), 'admin@hired.com')
    await user.type(getPasswordInput(), 'Admin@123')
    await user.click(getSubmitButton())

    await waitFor(() => {
      expect(
        screen.getByText("Can't reach the server. Check your connection and try again.")
      ).toBeInTheDocument()
    })
  })

  it('a real refresh failure clears the session, redirects to login and shows session expired banner (not on manual sign out)', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'stale_token_xyz',
      expiresIn: 900,
      admin: { id: 'adm_001', email: 'admin@hired.com', name: 'Admin', isSuperAdmin: false },
    })

    server.use(
      http.get('/api/test-protected-route', () => {
        return HttpResponse.json({ status: 'error', code: 'UNAUTHORIZED' }, { status: 401 })
      }),
      http.post(AUTH_ENDPOINTS.REFRESH, () => {
        return HttpResponse.json({ status: 'error', code: 'UNAUTHORIZED' }, { status: 401 })
      })
    )

    await expect(httpClient.get('/api/test-protected-route')).rejects.toThrow()

    expect(useAuthStore.getState().status).toBe('unauthenticated')
    expect(useAuthStore.getState().sessionExpired).toBe(true)

    renderApp('/login')

    expect(screen.getByText('Your session expired. Please sign in again.')).toBeInTheDocument()
  })

  it('after sign out a protected route redirects to login', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'valid_token',
      expiresIn: 900,
      admin: { id: 'adm_001', email: 'admin@hired.com', name: 'Operations Admin', isSuperAdmin: false },
    })

    const { router } = renderApp('/dashboard')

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
    expect(useAuthStore.getState().sessionExpired).toBe(false)

    // Navigate to protected route /orders wrapped in act
    await act(async () => {
      await router.navigate('/orders')
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/login')
      expect(screen.getByRole('heading', { level: 1, name: 'Admin Sign In' })).toBeInTheDocument()
    })
  })
})
