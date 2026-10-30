import '@testing-library/jest-dom/vitest';
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { tokenStorage } from '../services/tokenStorage';
import {
  buildSuspensionWarningMessage,
  extractSuspensionReason,
  isAccountSuspendedError,
  resetAccountSuspensionState,
} from '../services/accountSuspensionManager';
import {
  resetSessionExpirationState,
} from '../services/sessionExpirationManager';
import {
  restoreSessionOnce,
  resetRestorePromise,
} from '../hooks/useSessionRestore';
import { apiClient } from '../services/api/apiClient';
import { PartnerActivationForm } from '../components/PartnerActivationForm';
import { SessionExpirationBanner } from '../components/SessionExpirationBanner';
import { toast, useToastStore } from '../store/useToastStore';

describe('Account Suspension Flow (403 ACCOUNT_SUSPENDED)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    resetRestorePromise();
    resetSessionExpirationState();
    resetAccountSuspensionState();
    localStorage.clear();
    sessionStorage.clear();
    useAuthStore.getState().clearSession();
    useAuthStore.getState().setSessionExpired(false);
    useAuthStore.getState().setSessionExpiredWarning(false);
    useAuthStore.getState().setAccountSuspended(false, null);
    useToastStore.getState().clearToasts();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe('Message Builder and Reason Extractor', () => {
    it('formats warning message with custom reason', () => {
      const msg = buildSuspensionWarningMessage('invalid payment details');
      expect(msg).toBe(
        'Your account has been suspended by admin due to invalid payment details - contact HireD admin to proceed furthur.'
      );
    });

    it('formats warning message cleanly when reason is missing', () => {
      const msg = buildSuspensionWarningMessage(null);
      expect(msg).toBe(
        'Your account has been suspended by admin - contact HireD admin to proceed furthur.'
      );
    });

    it('extracts reason from nested error details object', () => {
      const payload = {
        success: false,
        statusCode: 403,
        error: {
          code: 'ACCOUNT_SUSPENDED',
          message: 'Your account is suspended. Please contact HireD support.',
          details: {
            reason: 'invalid payment details',
          },
        },
      };

      expect(isAccountSuspendedError(payload)).toBe(true);
      expect(extractSuspensionReason(payload)).toBe('invalid payment details');
    });
  });

  describe('Page Refresh / Session Restore Handling', () => {
    it('catches 403 ACCOUNT_SUSPENDED on page refresh (/me endpoint), triggers warning and logs out', async () => {
      tokenStorage.setAccessToken('active_session_token', 900);
      const toastSpy = vi.spyOn(toast, 'warning');

      const backendSuspendedResponse = {
        success: false,
        statusCode: 403,
        error: {
          code: 'ACCOUNT_SUSPENDED',
          message: 'Your account is suspended. Please contact HireD support.',
          details: {
            reason: 'invalid payment details',
          },
        },
        timestamp: '2026-10-30T18:23:41.646Z',
        requestId: 'UNKNOWN_REQ',
      };

      globalThis.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/v1/company/auth/me')) {
          return Promise.resolve(
            new Response(JSON.stringify(backendSuspendedResponse), {
              status: 403,
              headers: { 'Content-Type': 'application/json' },
            })
          );
        }
        return Promise.reject(new Error(`Unhandled fetch: ${url}`));
      });

      await restoreSessionOnce({ force: true });

      const state = useAuthStore.getState();
      expect(state.status).toBe('unauthenticated');
      expect(state.isAuthenticated).toBe(false);
      expect(state.accessToken).toBeNull();
      expect(state.accountSuspended).toBe(true);
      expect(state.accountSuspendedMessage).toBe(
        'Your account has been suspended by admin due to invalid payment details - contact HireD admin to proceed furthur.'
      );

      // Verify persistent warning toast was emitted
      expect(toastSpy).toHaveBeenCalledWith(
        'Your account has been suspended by admin due to invalid payment details - contact HireD admin to proceed furthur.',
        'Account Suspended',
        expect.any(Number)
      );
    });

    it('renders the suspension warning alert on PartnerActivationForm after logout redirect', () => {
      const warning =
        'Your account has been suspended by admin due to invalid payment details - contact HireD admin to proceed furthur.';
      useAuthStore.getState().setAccountSuspended(true, warning);

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      });

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <PartnerActivationForm />
          </MemoryRouter>
        </QueryClientProvider>
      );

      const alertEl = screen.getByTestId('account-suspended-alert');
      expect(alertEl).toBeInTheDocument();
      expect(alertEl).toHaveTextContent(
        'Your account has been suspended by admin due to invalid payment details - contact HireD admin to proceed furthur.'
      );
    });

    it('renders SessionExpirationBanner with the suspension warning message', () => {
      const warning =
        'Your account has been suspended by admin due to invalid payment details - contact HireD admin to proceed furthur.';
      useAuthStore.getState().setAccountSuspended(true, warning);

      render(<SessionExpirationBanner />);

      const bannerEl = screen.getByTestId('account-suspended-banner');
      expect(bannerEl).toBeInTheDocument();
      expect(bannerEl).toHaveTextContent(warning);
    });
  });

  describe('Global Route / ApiClient Interception', () => {
    it('intercepts 403 ACCOUNT_SUSPENDED from any route via apiClient and triggers suspension flow', async () => {
      const toastSpy = vi.spyOn(toast, 'warning');
      useAuthStore.setState({ accessToken: 'valid_mock_token', status: 'authenticated', isAuthenticated: true });

      const backendSuspendedResponse = {
        success: false,
        statusCode: 403,
        error: {
          code: 'ACCOUNT_SUSPENDED',
          message: 'Your account is suspended. Please contact HireD support.',
          details: {
            reason: 'unpaid corporate invoices',
          },
        },
      };

      globalThis.fetch = vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(JSON.stringify(backendSuspendedResponse), {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          })
        )
      );

      await expect(
        apiClient.get('/api/v1/company/trip-requests')
      ).rejects.toThrow();

      const state = useAuthStore.getState();
      expect(state.status).toBe('unauthenticated');
      expect(state.accountSuspended).toBe(true);
      expect(state.accountSuspendedMessage).toBe(
        'Your account has been suspended by admin due to unpaid corporate invoices - contact HireD admin to proceed furthur.'
      );

      expect(toastSpy).toHaveBeenCalledWith(
        'Your account has been suspended by admin due to unpaid corporate invoices - contact HireD admin to proceed furthur.',
        'Account Suspended',
        expect.any(Number)
      );
    });
  });
});
