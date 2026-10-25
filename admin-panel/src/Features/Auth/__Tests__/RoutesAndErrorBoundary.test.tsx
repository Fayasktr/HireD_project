import { useState } from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { PrivateRoute, PublicRoute } from '@/Features/Auth/Guards'
import { ErrorBoundary } from '@/Components/Error'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { LOGIN, DASHBOARD } from '@/Lib/Constants'

// Helper component that throws an error when trigger is set
function FaultyComponent({ shouldThrow = false }: { shouldThrow?: boolean }) {
  if (shouldThrow) {
    throw new Error('Explosion in child component!')
  }
  return <div data-testid="child-content">Safe Child Content</div>
}

describe('Enterprise Routing Guards & ErrorBoundary Test Suite', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
    vi.restoreAllMocks()
  })

  describe('PrivateRoute Guard', () => {
    it('renders child element when user is fully authenticated', () => {
      useAuthStore.getState().setSession({
        accessToken: 'valid_access_token_123',
        expiresIn: 900,
        admin: {
          id: 'adm_1',
          email: 'admin@hired.com',
          name: 'Super Admin',
          isSuperAdmin: true,
          role: 'super_admin',
        },
      })

      const router = createMemoryRouter([
        {
          path: '/protected',
          element: (
            <PrivateRoute>
              <div data-testid="protected-content">Secret Operational Panel</div>
            </PrivateRoute>
          ),
        },
      ], { initialEntries: ['/protected'] })

      render(<RouterProvider router={router} />)

      expect(screen.getByTestId('protected-content')).toBeInTheDocument()
      expect(screen.getByText('Secret Operational Panel')).toBeInTheDocument()
    })

    it('renders outlet when used as a layout route for authenticated users', () => {
      useAuthStore.getState().setSession({
        accessToken: 'valid_access_token_123',
        expiresIn: 900,
        admin: {
          id: 'adm_1',
          email: 'admin@hired.com',
          name: 'Regular Admin',
          isSuperAdmin: false,
        },
      })

      const router = createMemoryRouter([
        {
          element: <PrivateRoute />,
          children: [
            {
              path: '/nested-protected',
              element: <div data-testid="nested-content">Nested Outlet Content</div>,
            },
          ],
        },
      ], { initialEntries: ['/nested-protected'] })

      render(<RouterProvider router={router} />)

      expect(screen.getByTestId('nested-content')).toBeInTheDocument()
    })

    it('redirects unauthenticated user to login with preserved ?from query param', () => {
      useAuthStore.getState().setStatus('unauthenticated')

      const router = createMemoryRouter([
        {
          path: '/sensitive-trips',
          element: (
            <PrivateRoute>
              <div>Sensitive Content</div>
            </PrivateRoute>
          ),
        },
        {
          path: LOGIN,
          element: <div data-testid="login-page">Login Page</div>,
        },
      ], { initialEntries: ['/sensitive-trips'] })

      render(<RouterProvider router={router} />)

      expect(screen.getByTestId('login-page')).toBeInTheDocument()
      expect(screen.queryByText('Sensitive Content')).not.toBeInTheDocument()
      expect(router.state.location.pathname).toBe(LOGIN)
      expect(router.state.location.search).toContain('from=%2Fsensitive-trips')
    })

    it('displays loading screen while authentication status is checking', () => {
      useAuthStore.getState().setStatus('checking')

      const router = createMemoryRouter([
        {
          path: '/trips',
          element: (
            <PrivateRoute>
              <div>Trips Management</div>
            </PrivateRoute>
          ),
        },
      ], { initialEntries: ['/trips'] })

      render(<RouterProvider router={router} />)

      expect(screen.getByText('Authenticating session...')).toBeInTheDocument()
      expect(screen.queryByText('Trips Management')).not.toBeInTheDocument()
    })

    it('enforces allowedRoles restriction and redirects unauthorized roles to dashboard', () => {
      useAuthStore.getState().setSession({
        accessToken: 'valid_access_token_123',
        expiresIn: 900,
        admin: {
          id: 'adm_ops',
          email: 'ops@hired.com',
          name: 'Ops Admin',
          isSuperAdmin: false,
          role: 'admin',
        },
      })

      const router = createMemoryRouter([
        {
          path: '/super-only',
          element: (
            <PrivateRoute allowedRoles={['super_admin']}>
              <div>Super Admin Exclusives</div>
            </PrivateRoute>
          ),
        },
        {
          path: DASHBOARD,
          element: <div data-testid="dashboard-page">Dashboard Area</div>,
        },
      ], { initialEntries: ['/super-only'] })

      render(<RouterProvider router={router} />)

      expect(screen.getByTestId('dashboard-page')).toBeInTheDocument()
      expect(screen.queryByText('Super Admin Exclusives')).not.toBeInTheDocument()
    })
  })

  describe('PublicRoute Guard', () => {
    it('renders child element or outlet when user is unauthenticated', () => {
      useAuthStore.getState().setStatus('unauthenticated')

      const router = createMemoryRouter([
        {
          path: LOGIN,
          element: (
            <PublicRoute>
              <div data-testid="public-login">Sign In Form</div>
            </PublicRoute>
          ),
        },
      ], { initialEntries: [LOGIN] })

      render(<RouterProvider router={router} />)

      expect(screen.getByTestId('public-login')).toBeInTheDocument()
    })

    it('redirects authenticated user away from public login route to dashboard', () => {
      useAuthStore.getState().setSession({
        accessToken: 'valid_token_abc',
        expiresIn: 900,
        admin: {
          id: 'adm_1',
          email: 'admin@hired.com',
          name: 'Logged Admin',
          isSuperAdmin: false,
        },
      })

      const router = createMemoryRouter([
        {
          path: LOGIN,
          element: (
            <PublicRoute>
              <div>Sign In Form</div>
            </PublicRoute>
          ),
        },
        {
          path: DASHBOARD,
          element: <div data-testid="dashboard-view">Dashboard Landed</div>,
        },
      ], { initialEntries: [LOGIN] })

      render(<RouterProvider router={router} />)

      expect(screen.getByTestId('dashboard-view')).toBeInTheDocument()
      expect(screen.queryByText('Sign In Form')).not.toBeInTheDocument()
    })

    it('redirects authenticated user to original from query param if available', () => {
      useAuthStore.getState().setSession({
        accessToken: 'valid_token_abc',
        expiresIn: 900,
        admin: {
          id: 'adm_1',
          email: 'admin@hired.com',
          name: 'Logged Admin',
          isSuperAdmin: false,
        },
      })

      const router = createMemoryRouter([
        {
          path: LOGIN,
          element: <PublicRoute />,
          children: [
            {
              path: LOGIN,
              element: <div>Sign In</div>,
            },
          ],
        },
        {
          path: '/orders',
          element: <div data-testid="orders-view">Orders Screen</div>,
        },
      ], { initialEntries: [`${LOGIN}?from=%2Forders`] })

      render(<RouterProvider router={router} />)

      expect(screen.getByTestId('orders-view')).toBeInTheDocument()
    })

    it('allows access to authenticated user when restricted = false', () => {
      useAuthStore.getState().setSession({
        accessToken: 'valid_token_abc',
        expiresIn: 900,
        admin: {
          id: 'adm_1',
          email: 'admin@hired.com',
          name: 'Logged Admin',
          isSuperAdmin: false,
        },
      })

      const router = createMemoryRouter([
        {
          path: '/terms',
          element: (
            <PublicRoute restricted={false}>
              <div data-testid="unrestricted-terms">Public Terms Document</div>
            </PublicRoute>
          ),
        },
      ], { initialEntries: ['/terms'] })

      render(<RouterProvider router={router} />)

      expect(screen.getByTestId('unrestricted-terms')).toBeInTheDocument()
    })
  })

  describe('ErrorBoundary Component', () => {
    it('catches render errors in child tree and displays standard ErrorFallback UI', () => {
      // Suppress console.error in test runner for expected throw
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      render(
        <ErrorBoundary>
          <FaultyComponent shouldThrow={true} />
        </ErrorBoundary>
      )

      expect(screen.getByRole('alert')).toBeInTheDocument()
      expect(screen.getByText('Something went wrong')).toBeInTheDocument()
      expect(screen.getByText('Application Error')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /go to dashboard/i })).toBeInTheDocument()

      consoleErrorSpy.mockRestore()
    })

    it('invokes custom onError callback with caught error and errorInfo', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      const onErrorMock = vi.fn()

      render(
        <ErrorBoundary onError={onErrorMock}>
          <FaultyComponent shouldThrow={true} />
        </ErrorBoundary>
      )

      expect(onErrorMock).toHaveBeenCalledTimes(1)
      expect(onErrorMock).toHaveBeenCalledWith(
        expect.any(Error),
        expect.objectContaining({ componentStack: expect.any(String) })
      )

      consoleErrorSpy.mockRestore()
    })

    it('renders custom ReactNode fallback when provided', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      render(
        <ErrorBoundary fallback={<div data-testid="custom-fallback">Custom Safe Shelter</div>}>
          <FaultyComponent shouldThrow={true} />
        </ErrorBoundary>
      )

      expect(screen.getByTestId('custom-fallback')).toBeInTheDocument()
      expect(screen.getByText('Custom Safe Shelter')).toBeInTheDocument()

      consoleErrorSpy.mockRestore()
    })

    it('renders custom function fallback with reset capability', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      const user = userEvent.setup()

      function StatefulContainer() {
        const [fail, setFail] = useState(true)
        return (
          <ErrorBoundary
            fallback={({ error, resetErrorBoundary }) => (
              <div>
                <span data-testid="error-message">{error?.message}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFail(false)
                    resetErrorBoundary?.()
                  }}
                >
                  Custom Reset
                </button>
              </div>
            )}
          >
            <FaultyComponent shouldThrow={fail} />
          </ErrorBoundary>
        )
      }

      render(<StatefulContainer />)

      expect(screen.getByTestId('error-message')).toHaveTextContent('Explosion in child component!')

      await user.click(screen.getByRole('button', { name: 'Custom Reset' }))

      expect(screen.getByTestId('child-content')).toHaveTextContent('Safe Child Content')

      consoleErrorSpy.mockRestore()
    })

    it('automatically resets error when resetKeys change', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      function ResetKeysContainer({ pageKey, shouldThrow }: { pageKey: string; shouldThrow: boolean }) {
        return (
          <ErrorBoundary resetKeys={[pageKey]}>
            <FaultyComponent shouldThrow={shouldThrow} />
          </ErrorBoundary>
        )
      }

      const { rerender } = render(<ResetKeysContainer pageKey="page-1" shouldThrow={true} />)

      expect(screen.getByRole('alert')).toBeInTheDocument()

      // Change resetKeys (pageKey changes from page-1 to page-2) and child no longer throws
      rerender(<ResetKeysContainer pageKey="page-2" shouldThrow={false} />)

      expect(screen.getByTestId('child-content')).toBeInTheDocument()

      consoleErrorSpy.mockRestore()
    })
  })
})
