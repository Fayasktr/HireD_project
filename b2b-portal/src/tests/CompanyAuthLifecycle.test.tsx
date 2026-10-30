import '@testing-library/jest-dom/vitest';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import {
  tokenStorage,
  setExplicitLogout,
  isExplicitlyLoggedOut,
} from '../services/tokenStorage';
import {
  triggerSessionExpiration,
  resetSessionExpirationState,
  registerQueryClient,
  SESSION_EXPIRED_MESSAGE,
} from '../services/sessionExpirationManager';
import { logoutCompanyApi } from '../services/authService';
import {
  restoreSessionOnce,
  resetRestorePromise,
  shouldAttemptSessionRestore,
} from '../hooks/useSessionRestore';
import { PrivateRoute } from '../routes/guards/PrivateRoute';
import { PublicRoute } from '../routes/guards/PublicRoute';
import { PartnerActivationForm } from '../components/PartnerActivationForm';
import { SessionExpirationBanner } from '../components/SessionExpirationBanner';

describe('B2B Portal Company Authentication Lifecycle', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    resetRestorePromise();
    resetSessionExpirationState();
    localStorage.clear();
    sessionStorage.clear();
    useAuthStore.getState().clearSession();
    useAuthStore.getState().setSessionExpired(false);
    useAuthStore.getState().setSessionExpiredWarning(false);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 1. Three-State Auth Machine & Zero-Flash Initialization
  // ──────────────────────────────────────────────────────────────────────────
  describe('Three-State Authentication Machine', () => {
    it('initializes to unauthenticated when no stored token or session exists', () => {
      expect(shouldAttemptSessionRestore()).toBe(false);
      expect(useAuthStore.getState().status).toBe('unauthenticated');
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
    });

    it('initializes to checking when a provisional token exists in storage, without assuming authenticated state', () => {
      tokenStorage.setAccessToken('mock_candidate_token', 900);
      expect(tokenStorage.getAccessToken()).toBe('mock_candidate_token');
      expect(shouldAttemptSessionRestore()).toBe(true);

      // Store isAuthenticated MUST be false until verified by server
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
    });

    it('suppresses restoration when explicit logout tombstone is present', () => {
      tokenStorage.setAccessToken('stale_token', 900);
      setExplicitLogout(true);

      expect(isExplicitlyLoggedOut()).toBe(true);
      expect(shouldAttemptSessionRestore()).toBe(false);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 2. Deterministic Session Restoration (GET /me gatekeeper)
  // ──────────────────────────────────────────────────────────────────────────
  describe('Session Restoration Flow', () => {
    it('validates candidate access token via GET /me and transitions to authenticated on success', async () => {
      tokenStorage.setAccessToken('valid_jwt_token', 900);

      globalThis.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/company/auth/me')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                success: true,
                statusCode: 200,
                data: {
                  id: 'comp_123',
                  companyName: 'Acme Logistics',
                  contactEmail: 'ops@acme.com',
                  isActive: true,
                },
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            )
          );
        }
        return Promise.reject(new Error(`Unhandled fetch: ${url}`));
      });

      await restoreSessionOnce({ force: true });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/company/auth/me'),
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            Authorization: 'Bearer valid_jwt_token',
          }),
        })
      );

      const state = useAuthStore.getState();
      expect(state.status).toBe('authenticated');
      expect(state.isAuthenticated).toBe(true);
      expect(state.company?.companyName).toBe('Acme Logistics');
      expect(state.company?.contactEmail).toBe('ops@acme.com');
    });

    it('falls back to HttpOnly cookie /refresh when candidate token returns 401, then verifies new token with /me', async () => {
      tokenStorage.setAccessToken('expired_jwt_token', 900);

      globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        if (url.includes('/api/v1/company/auth/me')) {
          const authHeader = (init?.headers as Record<string, string>)?.Authorization;
          if (authHeader === 'Bearer expired_jwt_token') {
            return Promise.resolve(
              new Response(
                JSON.stringify({ success: false, statusCode: 401, message: 'Token expired' }),
                { status: 401, headers: { 'Content-Type': 'application/json' } }
              )
            );
          }
          if (authHeader === 'Bearer rotated_access_token') {
            return Promise.resolve(
              new Response(
                JSON.stringify({
                  success: true,
                  statusCode: 200,
                  data: {
                    id: 'comp_123',
                    companyName: 'Rotated Corp',
                    contactEmail: 'rotated@corp.com',
                    isActive: true,
                  },
                }),
                { status: 200, headers: { 'Content-Type': 'application/json' } }
              )
            );
          }
        }

        if (url.includes('/api/v1/company/auth/refresh')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                success: true,
                statusCode: 200,
                message: 'Token rotated',
                data: {
                  accessToken: 'rotated_access_token',
                  expiresIn: 900,
                },
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } }
            )
          );
        }

        return Promise.reject(new Error(`Unhandled fetch: ${url}`));
      });

      await restoreSessionOnce({ force: true });

      expect(useAuthStore.getState().status).toBe('authenticated');
      expect(useAuthStore.getState().accessToken).toBe('rotated_access_token');
      expect(tokenStorage.getAccessToken()).toBe('rotated_access_token');
      expect(useAuthStore.getState().company?.companyName).toBe('Rotated Corp');
    });

    it('does NOT clear session or trigger session expiration on temporary network failure', async () => {
      tokenStorage.setAccessToken('valid_jwt_token', 900);

      globalThis.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/company/auth/me')) {
          return Promise.reject(new TypeError('Failed to fetch'));
        }
        return Promise.reject(new Error(`Unhandled fetch: ${url}`));
      });

      await restoreSessionOnce({ force: true });

      // In network failure, status stays unauthenticated/offline, but tokens are preserved!
      expect(useAuthStore.getState().status).toBe('unauthenticated');
      expect(useAuthStore.getState().sessionExpired).toBe(false);
      expect(useAuthStore.getState().sessionExpiredWarning).toBe(false);
      expect(tokenStorage.getAccessToken()).toBe('valid_jwt_token');
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 3. Single-Flight Session Expiration & Query Cache Eviction
  // ──────────────────────────────────────────────────────────────────────────
  describe('Session Expiration & Query Cache Invalidation', () => {
    it('triggers single-flight expiration warning, evicts React Query cache, and transitions to unauthenticated', async () => {
      const mockQueryClient = {
        clear: vi.fn(),
      } as unknown as QueryClient;

      registerQueryClient(mockQueryClient);

      tokenStorage.setAccessToken('revoked_token', 900);
      useAuthStore.getState().setSession({
        accessToken: 'revoked_token',
        company: { id: 'c1', companyName: 'Test', contactEmail: 'test@c.com' },
      });

      expect(useAuthStore.getState().isAuthenticated).toBe(true);

      triggerSessionExpiration();

      expect(mockQueryClient.clear).toHaveBeenCalledTimes(1);
      expect(useAuthStore.getState().status).toBe('unauthenticated');
      expect(useAuthStore.getState().sessionExpired).toBe(true);
      expect(useAuthStore.getState().sessionExpiredWarning).toBe(true);
      expect(useAuthStore.getState().expirationWarningMessage).toBe(SESSION_EXPIRED_MESSAGE);

      // Duplicate triggers while active must be ignored (single-flight)
      triggerSessionExpiration();
      expect(mockQueryClient.clear).toHaveBeenCalledTimes(1);
    });

    it('renders the session expiration banner when active', () => {
      useAuthStore.getState().setSessionExpiredWarning(true, SESSION_EXPIRED_MESSAGE);

      render(<SessionExpirationBanner />);

      const banner = screen.getByTestId('session-expiration-banner');
      expect(banner).toBeInTheDocument();
      expect(banner).toHaveTextContent(SESSION_EXPIRED_MESSAGE);
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 4. Refresh Token Elimination from Frontend
  // ──────────────────────────────────────────────────────────────────────────
  describe('Zero-Storage Refresh Token Rule', () => {
    it('never persists refresh token strings to localStorage or tokenStorage', () => {
      tokenStorage.clearAll();
      localStorage.setItem('hired_refresh_token', 'leak_attempt');
      tokenStorage.clearAll();

      expect(localStorage.getItem('hired_refresh_token')).toBeNull();
      expect((tokenStorage as Record<string, unknown>).getRefreshToken).toBeUndefined();
    });

    it('calls POST /logout with credentials: include and does not send refreshToken in request body', async () => {
      tokenStorage.setAccessToken('active_session_token');

      globalThis.fetch = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ success: true, message: 'Logged out' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

      await logoutCompanyApi();

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/company/auth/logout'),
        expect.objectContaining({
          method: 'POST',
          credentials: 'include',
        })
      );

      // Verify request body was NOT sent or did not contain refreshToken
      const callArgs = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
      const requestInit = callArgs[1] as RequestInit;
      expect(requestInit.body).toBeUndefined();

      expect(isExplicitlyLoggedOut()).toBe(true);
      expect(useAuthStore.getState().status).toBe('unauthenticated');
      expect(tokenStorage.getAccessToken()).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 5. Route Protection & Zero-Flash UI
  // ──────────────────────────────────────────────────────────────────────────
  describe('Route Guards', () => {
    it('PrivateRoute blocks rendering during checking status and shows PageLoader', () => {
      useAuthStore.getState().setStatus('checking');

      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <PrivateRoute>
                  <div>Protected Operations Dashboard</div>
                </PrivateRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.queryByText('Protected Operations Dashboard')).not.toBeInTheDocument();
      expect(screen.getByTestId('page-loader-spinner')).toBeInTheDocument();
    });

    it('PrivateRoute renders inert view when session expiration warning is active', () => {
      useAuthStore.getState().setSessionExpiredWarning(true, SESSION_EXPIRED_MESSAGE);

      render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route
              path="/dashboard"
              element={
                <PrivateRoute>
                  <div>Protected Operations Dashboard</div>
                </PrivateRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      );

      const inertContainer = screen.getByTestId('session-expiring-inert');
      expect(inertContainer).toBeInTheDocument();
      expect(screen.getByText('Protected Operations Dashboard')).toBeInTheDocument();
    });

    it('PublicRoute blocks during checking status and redirects authenticated user away from login', () => {
      useAuthStore.getState().setStatus('checking');

      const { rerender } = render(
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route
              path="/"
              element={
                <PublicRoute>
                  <div>Public Login Screen</div>
                </PublicRoute>
              }
            />
            <Route path="/dashboard" element={<div>Dashboard Landed</div>} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.queryByText('Public Login Screen')).not.toBeInTheDocument();
      expect(screen.getByTestId('page-loader-spinner')).toBeInTheDocument();

      // Transition to authenticated
      act(() => {
        useAuthStore.getState().setSession({
          accessToken: 'authenticated_token',
          company: { id: 'c1', companyName: 'Acme', contactEmail: 'ops@acme.com' },
        });
      });

      rerender(
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route
              path="/"
              element={
                <PublicRoute>
                  <div>Public Login Screen</div>
                </PublicRoute>
              }
            />
            <Route path="/dashboard" element={<div>Dashboard Landed</div>} />
          </Routes>
        </MemoryRouter>
      );

      expect(screen.getByText('Dashboard Landed')).toBeInTheDocument();
    });
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 6. PartnerActivationForm Expiration Banner & Safe Redirection
  // ──────────────────────────────────────────────────────────────────────────
  describe('PartnerActivationForm Integration', () => {
    it('renders the session expired alert when redirected following expiration', () => {
      useAuthStore.getState().setSessionExpired(true);

      const queryClient = new QueryClient();

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/?from=%2Fdashboard%2Factive-trips']}>
            <PartnerActivationForm />
          </MemoryRouter>
        </QueryClientProvider>
      );

      const alert = screen.getByTestId('session-expired-alert');
      expect(alert).toBeInTheDocument();
      expect(alert).toHaveTextContent('Your session expired. Please sign in again.');
    });
  });
});
