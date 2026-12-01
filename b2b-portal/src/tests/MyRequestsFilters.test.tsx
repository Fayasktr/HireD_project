import '@testing-library/jest-dom/vitest';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MyRequestsPage } from '@/pages/MyRequestsPage';
import { useAuthStore } from '@/store/useAuthStore';
import { tokenStorage } from '@/services/tokenStorage';
import { useToastStore } from '@/store/useToastStore';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('MyRequestsPage — Credit Hold & Trip Category Filtering', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    useToastStore.getState().clearToasts();

    tokenStorage.setAccessToken('test-jwt-token', 900);
    useAuthStore.setState({
      status: 'authenticated',
      isAuthenticated: true,
      accessToken: 'test-jwt-token',
      user: {
        id: 'usr-1',
        email: 'ops@apex.local',
        companyName: 'Apex Freight Logistics',
        role: 'COMPANY_ADMIN',
      },
      company: {
        id: 'cmp-1',
        companyName: 'Apex Freight Logistics',
        contactEmail: 'ops@apex.local',
      },
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function setupFetch() {
    const requestedUrls: string[] = [];

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url.includes('/api/v1/company/auth/me')) {
        return jsonResponse({ success: true, data: { companyName: 'Apex Freight Logistics' } });
      }
      if (url.includes('/api/v1/company/vehicles')) {
        return jsonResponse({ success: true, data: { vehicles: [] } });
      }
      if (url.includes('/api/v1/company/dashboard/counts')) {
        return jsonResponse({
          success: true,
          data: { pendingRequestsCount: 1, activeTripsCount: 0, fleetCount: 0 },
        });
      }
      if (url.includes('/api/v1/company/trip-requests')) {
        requestedUrls.push(url);
        return jsonResponse({
          success: true,
          data: {
            tripRequests: [
              {
                id: 'req-1',
                code: 'ORD-261130-0001',
                status: 'HELD_FOR_CREDIT_APPROVAL',
                source: 'B2B_PORTAL',
                companyId: 'cmp-1',
                category: 'OTHER_WORKS',
                workType: 'Workshop Service',
                pickupAddress: 'Kochi Yard',
                dropAddress: 'Service Center',
                scheduledAt: new Date().toISOString(),
                vehicleType: 'car',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
            pagination: {
              total: 1,
              page: 1,
              limit: 5,
              totalPages: 1,
              statusCounts: {
                RECEIVED: 0,
                HELD_FOR_CREDIT_APPROVAL: 1,
                ACCEPTED: 0,
                DRIVER_ASSIGNED: 0,
                ONGOING: 0,
                COMPLETED: 0,
                REJECTED: 0,
                CANCELLED: 0,
              },
            },
          },
        });
      }
      return jsonResponse({ success: true, data: {} });
    }) as unknown as typeof fetch;

    return { requestedUrls };
  }

  function renderPage() {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/requests']}>
          <MyRequestsPage />
        </MemoryRouter>
      </QueryClientProvider>
    );
  }

  it('stages Credit Hold status and Trip Category filters cleanly, sends params on Apply, and clears chips synchronously', async () => {
    const { requestedUrls } = setupFetch();
    renderPage();

    await waitFor(() => expect(requestedUrls.length).toBe(1));
    const initialCallsCount = requestedUrls.length;

    // Open Filter Requests drawer
    fireEvent.click(screen.getByRole('button', { name: /Open filter options/i }));
    const dialog = await screen.findByRole('dialog', { name: /Filter Transportation Requests/i });

    // Verify Credit Hold & all 4 categories are rendered
    const creditHoldBtn = within(dialog).getByRole('button', { name: /^Credit Hold$/i });
    const categoryGroup = within(dialog).getByRole('group', { name: /Filter by trip category/i });
    expect(within(categoryGroup).getByRole('button', { name: /^All Categories$/i })).toBeInTheDocument();
    expect(within(categoryGroup).getByRole('button', { name: /^Delivery$/i })).toBeInTheDocument();
    expect(within(categoryGroup).getByRole('button', { name: /^Return$/i })).toBeInTheDocument();
    expect(within(categoryGroup).getByRole('button', { name: /^Vehicle Change$/i })).toBeInTheDocument();
    const otherWorksBtn = within(categoryGroup).getByRole('button', { name: /^Other Works$/i });

    // Staged selections do not fire API calls yet
    fireEvent.click(creditHoldBtn);
    fireEvent.click(otherWorksBtn);
    expect(requestedUrls).toHaveLength(initialCallsCount);

    // Apply & View commits filters and fires GET with both query params
    fireEvent.click(within(dialog).getByRole('button', { name: /Apply & View/i }));

    await waitFor(() => expect(requestedUrls.length).toBe(initialCallsCount + 1));
    const appliedUrl = new URL(requestedUrls[requestedUrls.length - 1], 'http://localhost');
    expect(appliedUrl.searchParams.get('status')).toBe('HELD_FOR_CREDIT_APPROVAL');
    expect(appliedUrl.searchParams.get('category')).toBe('OTHER_WORKS');

    // Active Filter summary strip displays both formatted chips
    expect(await screen.findByText('Status: Credit Hold')).toBeInTheDocument();
    expect(screen.getByText('Category: Other Works')).toBeInTheDocument();

    // Clear Category chip triggers fetch without category param while retaining status
    fireEvent.click(screen.getByTitle('Clear category filter'));
    await waitFor(() => expect(requestedUrls.length).toBe(initialCallsCount + 2));
    const afterCategoryClear = new URL(requestedUrls[requestedUrls.length - 1], 'http://localhost');
    expect(afterCategoryClear.searchParams.get('category')).toBeNull();
    expect(afterCategoryClear.searchParams.get('status')).toBe('HELD_FOR_CREDIT_APPROVAL');

    // Clear Status chip restores cached unfiltered view without a duplicate fetch and syncs drawer state
    fireEvent.click(screen.getByTitle('Clear status filter'));
    await waitFor(() => expect(screen.queryByText('Status: Credit Hold')).not.toBeInTheDocument());
    expect(requestedUrls.length).toBe(initialCallsCount + 2);

    // Reopening drawer shows All Statuses & All Categories selected (not stale filters)
    fireEvent.click(screen.getByRole('button', { name: /Open filter options/i }));
    const reopenedDialog = await screen.findByRole('dialog', {
      name: /Filter Transportation Requests/i,
    });
    expect(within(reopenedDialog).getByRole('button', { name: /^All Statuses$/i })).toHaveClass(
      'bg-[#F3E8FA]'
    );
    expect(within(reopenedDialog).getByRole('button', { name: /^All Categories$/i })).toHaveClass(
      'bg-[#F3E8FA]'
    );
  });
});
