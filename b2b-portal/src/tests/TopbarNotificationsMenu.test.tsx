import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TopbarNotificationsMenu } from '../components/dashboard/TopbarNotificationsMenu';
import * as notificationService from '../services/notificationService';
import { useAuthStore } from '../store/useAuthStore';

function renderNotificationsMenu() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TopbarNotificationsMenu />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('TopbarNotificationsMenu (Live Partner Notifications)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAuthStore.setState({
      accessToken: 'test-company-token',
      status: 'authenticated',
      isAuthenticated: true,
      company: {
        id: 'comp-1',
        companyName: 'Acme Logistics',
        contactEmail: 'ops@acme.com',
      },
    });
  });

  it('renders live notifications and unread badge count, and marks one as read on click', async () => {
    vi.spyOn(notificationService, 'getCompanyNotificationsApi').mockResolvedValue({
      notifications: [
        {
          id: 'notif-live-1',
          title: 'Credit Limit Exceeded',
          body: 'Available revolving credit has reached ₹0.',
          type: 'CREDIT_LIMIT_EXCEEDED',
          isMarkAsRead: false,
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'notif-live-2',
          title: 'Trip Schedule Updated',
          body: 'Operations updated pickup time for #ORD-101.',
          type: 'TRIP_UPDATED',
          data: {
            orderId: 'ord-101',
            tripId: 'trp-101',
            tripCode: 'TRP-101',
            changedFields: 'pickup time',
          },
          isMarkAsRead: true,
          isRead: true,
          createdAt: new Date().toISOString(),
        },
      ],
      totalCount: 2,
      unreadCount: 1,
      page: 1,
      limit: 20,
      hasMore: false,
    });
    const markReadSpy = vi
      .spyOn(notificationService, 'markCompanyNotificationReadApi')
      .mockResolvedValue(undefined);

    renderNotificationsMenu();

    const bellBtn = await screen.findByRole('button', { name: /1 Unread Notifications/i });
    fireEvent.click(bellBtn);

    expect(await screen.findByText('Credit Limit Exceeded')).toBeInTheDocument();
    expect(screen.getByText('Trip Schedule Updated')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Credit Limit Exceeded'));
    await waitFor(() => {
      expect(markReadSpy).toHaveBeenCalledWith('notif-live-1');
    });
  });

  it('marks all notifications as read when clicking Mark all read', async () => {
    vi.spyOn(notificationService, 'getCompanyNotificationsApi').mockResolvedValue({
      notifications: [
        {
          id: 'notif-live-1',
          title: 'Order Approved',
          body: 'Credit hold approved for #ORD-202.',
          type: 'CREDIT_HOLD_APPROVED',
          isMarkAsRead: false,
          isRead: false,
          createdAt: new Date().toISOString(),
        },
      ],
      totalCount: 1,
      unreadCount: 1,
      page: 1,
      limit: 20,
      hasMore: false,
    });
    const markAllSpy = vi
      .spyOn(notificationService, 'markAllCompanyNotificationsReadApi')
      .mockResolvedValue(undefined);

    renderNotificationsMenu();

    const bellBtn = await screen.findByRole('button', { name: /1 Unread Notifications/i });
    fireEvent.click(bellBtn);

    const markAllBtn = await screen.findByRole('button', { name: /Mark all read/i });
    fireEvent.click(markAllBtn);

    await waitFor(() => {
      expect(markAllSpy).toHaveBeenCalledTimes(1);
    });
  });

  it('renders clean empty state when there are no notifications', async () => {
    vi.spyOn(notificationService, 'getCompanyNotificationsApi').mockResolvedValue({
      notifications: [],
      totalCount: 0,
      unreadCount: 0,
      page: 1,
      limit: 20,
      hasMore: false,
    });

    renderNotificationsMenu();

    const bellBtn = await screen.findByRole('button', { name: 'Notifications' });
    fireEvent.click(bellBtn);

    expect(await screen.findByText('No unread notifications')).toBeInTheDocument();
  });
});
