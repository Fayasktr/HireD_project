import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { NotificationDropdown } from '../Components/NotificationDropdown'
import { resetTestDatabase } from '@/Test/Handlers'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { server } from '@/Test/Setup'
import { http, HttpResponse } from 'msw'
import { NOTIFICATION_ENDPOINTS } from '../Api/NotificationEndpoints'
import { notificationApi } from '../Api/NotificationApi'

const mockedNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockedNavigate,
  }
})

describe('Staff NotificationDropdown Integration Suite', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    resetTestDatabase()
    vi.clearAllMocks()

    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    })

    // Set an authenticated admin in store
    useAuthStore.setState({
      admin: {
        id: 'admin-1',
        name: 'Sarah Admin',
        email: 'sarah@hired.in',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
      },
      accessToken: 'fake-jwt-token',
      status: 'authenticated',
    })
  })

  const renderDropdown = () => {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <NotificationDropdown />
        </MemoryRouter>
      </QueryClientProvider>
    )
  }

  it('renders notification trigger button with unread count badge', async () => {
    renderDropdown()

    // Bell button exists
    const bellBtn = screen.getByRole('button', { name: /notifications/i })
    expect(bellBtn).toBeInTheDocument()

    // Unread count badge shows 2 (from seed)
    const badge = await screen.findByTestId('notification-badge')
    expect(badge).toHaveTextContent('2')
  })

  it('opens notification dropdown on click and displays notifications list', async () => {
    const user = userEvent.setup()
    renderDropdown()

    const bellBtn = screen.getByRole('button', { name: /notifications/i })
    await user.click(bellBtn)

    // Dropdown container is open
    const dropdown = await screen.findByTestId('notification-dropdown-menu')
    expect(dropdown).toBeInTheDocument()

    // Header shows Notifications and unread chip
    expect(within(dropdown).getByText('Notifications')).toBeInTheDocument()
    expect(within(dropdown).getByText('2 unread')).toBeInTheDocument()

    // Verify unread notification titles from seed (Unread tab is active by default)
    expect(await within(dropdown).findByText('New Driver Leave Request')).toBeInTheDocument()
    expect(within(dropdown).getByText('B2C Trip Completed — Ready for Accounts')).toBeInTheDocument()

    // Switch to All tab to see read notifications as well
    await user.click(within(dropdown).getByRole('button', { name: /All \(3\)/i }))
    expect(within(dropdown).getByText('Driver Document Re-uploaded')).toBeInTheDocument()
  })

  it('filters notifications between All and Unread tabs', async () => {
    const user = userEvent.setup()
    renderDropdown()

    const bellBtn = screen.getByRole('button', { name: /notifications/i })
    await user.click(bellBtn)

    const dropdown = await screen.findByTestId('notification-dropdown-menu')

    // Click Unread tab
    const unreadTab = within(dropdown).getByRole('button', { name: /Unread \(2\)/i })
    await user.click(unreadTab)

    // Only 2 unread should be displayed
    expect(within(dropdown).getByText('New Driver Leave Request')).toBeInTheDocument()
    expect(within(dropdown).getByText('B2C Trip Completed — Ready for Accounts')).toBeInTheDocument()
    expect(within(dropdown).queryByText('Driver Document Re-uploaded')).not.toBeInTheDocument()

    // Switch back to All tab
    const allTab = within(dropdown).getByRole('button', { name: /All \(3\)/i })
    await user.click(allTab)
    expect(within(dropdown).getByText('Driver Document Re-uploaded')).toBeInTheDocument()
  })

  it('marks a notification as read and navigates to target entity when clicked', async () => {
    const user = userEvent.setup()
    renderDropdown()

    const bellBtn = screen.getByRole('button', { name: /notifications/i })
    await user.click(bellBtn)

    const dropdown = await screen.findByTestId('notification-dropdown-menu')

    // Click on leave request notification
    const leaveNotif = within(dropdown).getByTestId('notification-item-notif-1')
    await user.click(leaveNotif)

    expect(mockedNavigate).toHaveBeenCalledWith('/drivers?tab=availability')

    // Badge updates to 1 unread
    await screen.findByText('1')
  })

  it('marks all notifications as read when clicking Mark all read', async () => {
    const user = userEvent.setup()
    renderDropdown()

    const bellBtn = screen.getByRole('button', { name: /notifications/i })
    await user.click(bellBtn)

    const dropdown = await screen.findByTestId('notification-dropdown-menu')

    // Click "Mark all read" button
    const markAllBtn = within(dropdown).getByRole('button', { name: /Mark all read/i })
    await user.click(markAllBtn)

    // Badge disappears as unreadCount becomes 0
    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument()
  })

  it('deduplicates multiple identical broadcast notifications for the same event', async () => {
    // Provide duplicate notifications with identical leaveRequestId
    server.use(
      http.get(NOTIFICATION_ENDPOINTS.BASE, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            notifications: [
              {
                id: 'dup-1',
                userId: 'admin-1',
                title: 'New Driver Leave Request',
                body: 'Bharath OS requested leave for 2026-11-24.',
                type: 'DRIVER_LEAVE_REQUESTED',
                data: { leaveRequestId: 'leave-999', driverId: 'drv-9', forDate: '2026-11-24' },
                isMarkAsRead: false,
                isRead: false,
                createdAt: new Date().toISOString(),
              },
              {
                id: 'dup-2',
                userId: 'admin-2',
                title: 'New Driver Leave Request',
                body: 'Bharath OS requested leave for 2026-11-24.',
                type: 'DRIVER_LEAVE_REQUESTED',
                data: { leaveRequestId: 'leave-999', driverId: 'drv-9', forDate: '2026-11-24' },
                isMarkAsRead: false,
                isRead: false,
                createdAt: new Date().toISOString(),
              },
              {
                id: 'dup-3',
                userId: 'admin-3',
                title: 'New Driver Leave Request',
                body: 'Bharath OS requested leave for 2026-11-24.',
                type: 'DRIVER_LEAVE_REQUESTED',
                data: { leaveRequestId: 'leave-999', driverId: 'drv-9', forDate: '2026-11-24' },
                isMarkAsRead: false,
                isRead: false,
                createdAt: new Date().toISOString(),
              },
            ],
            totalCount: 3,
            unreadCount: 3,
            page: 1,
            limit: 20,
            hasMore: false,
          },
        })
      })
    )

    const user = userEvent.setup()
    renderDropdown()

    // Bell badge shows 1 (deduplicated unread)
    const badge = await screen.findByTestId('notification-badge')
    expect(badge).toHaveTextContent('1')

    const bellBtn = screen.getByRole('button', { name: /notifications/i })
    await user.click(bellBtn)

    const dropdown = await screen.findByTestId('notification-dropdown-menu')
    // All tab shows All (1) instead of 3
    expect(within(dropdown).getByRole('button', { name: /All \(1\)/i })).toBeInTheDocument()

    // Exactly 1 notification item rendered
    const items = within(dropdown).getAllByText('New Driver Leave Request')
    expect(items).toHaveLength(1)
  })

  it('verifies Mark all read dispatches PATCH request and updates state optimistically', async () => {
    const patchSpy = vi.spyOn(notificationApi, 'markAllNotificationsRead')

    const user = userEvent.setup()
    renderDropdown()

    const bellBtn = screen.getByRole('button', { name: /notifications/i })
    await user.click(bellBtn)

    const dropdown = await screen.findByTestId('notification-dropdown-menu')
    const markAllBtn = within(dropdown).getByRole('button', { name: /Mark all read/i })
    await user.click(markAllBtn)

    // Verify markAllNotificationsRead was invoked
    expect(patchSpy).toHaveBeenCalledTimes(1)

    // Unread count is immediately 0 and badge disappears
    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument()
    expect(within(dropdown).getByRole('button', { name: /Unread \(0\)/i })).toBeInTheDocument()
  })

  it('displays empty state when there are no notifications', async () => {
    // Override MSW to return empty list
    server.use(
      http.get(NOTIFICATION_ENDPOINTS.BASE, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            notifications: [],
            totalCount: 0,
            unreadCount: 0,
            page: 1,
            limit: 20,
            hasMore: false,
          },
        })
      })
    )

    const user = userEvent.setup()
    renderDropdown()

    const bellBtn = screen.getByRole('button', { name: /notifications/i })
    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument()

    await user.click(bellBtn)

    const dropdown = await screen.findByTestId('notification-dropdown-menu')
    expect(within(dropdown).getByText('No unread notifications')).toBeInTheDocument()

    await user.click(within(dropdown).getByRole('button', { name: /All \(0\)/i }))
    expect(within(dropdown).getByText('No notifications')).toBeInTheDocument()
    expect(within(dropdown).getByText(/You're all caught up with platform updates!/i)).toBeInTheDocument()
  })

  it('closes the dropdown and returns focus to the bell when Escape is pressed from a notification', async () => {
    const user = userEvent.setup()
    renderDropdown()

    const bellBtn = screen.getByRole('button', { name: /notifications/i })
    await user.click(bellBtn)

    const notification = await screen.findByTestId('notification-item-notif-1')
    notification.focus()
    expect(notification).toHaveFocus()

    await user.keyboard('{Escape}')

    expect(screen.queryByTestId('notification-dropdown-menu')).not.toBeInTheDocument()
    expect(bellBtn).toHaveFocus()
  })
})
