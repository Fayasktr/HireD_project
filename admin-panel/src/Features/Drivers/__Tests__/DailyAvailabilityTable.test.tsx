import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DailyAvailabilityTable } from '../Components/DailyAvailabilityTable'
import { driverApi } from '../Api/DriverApi'
import type { LeaveRequestListResponse } from '../Types'

vi.mock('../Api/DriverApi', () => ({
  driverApi: {
    getLeaveRequests: vi.fn(),
    reviewLeaveRequest: vi.fn(),
    setFirstWeekAvailability: vi.fn(),
  },
}))

describe('Daily Availability & Leave Requests Desk (FR-401 to FR-406)', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    })
    vi.clearAllMocks()
    useAuthStore.setState({ admin: { id: 'admin', name: 'Admin', email: 'admin@example.test', role: 'ADMIN', isSuperAdmin: false } })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const mockLeaveData: LeaveRequestListResponse = {
    items: [
      {
        id: 'req-1',
        driverId: 'drv-1',
        forDate: '2026-11-25',
        responseStatus: 'NO',
        requestStatus: 'PENDING',
        reason: 'Family emergency',
        createdAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
        slaDueAt: new Date(Date.now() + 150 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
        driver: {
          id: 'drv-1',
          driverCode: 'DRV-101',
          fullName: 'Anil Kumar',
          phone: '9847111222',
        },
      },
      {
        id: 'req-2',
        driverId: 'drv-2',
        forDate: '2026-11-26',
        responseStatus: 'NO',
        requestStatus: 'PENDING',
        reason: 'Medical checkup',
        createdAt: new Date(Date.now() - 190 * 60 * 1000).toISOString(),
        slaDueAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
        updatedAt: new Date().toISOString(),
        driver: {
          id: 'drv-2',
          driverCode: 'DRV-102',
          fullName: 'Sunil Menon',
          phone: '9847222333',
        },
      },
    ],
    pagination: {
      page: 1,
      limit: 20,
      total: 2,
      totalPages: 1,
    },
  }

  it('renders leave requests table with 3-hour SLA countdown and overdue indicators', async () => {
    // Pin to 10:00 AM IST (operating hours 9 AM - 9 PM IST) so 150m SLA isn't shrunk by overnight gap
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date('2026-11-25T10:00:00+05:30'))

    const nowMs = Date.now()
    const timedLeaveData: LeaveRequestListResponse = {
      ...mockLeaveData,
      items: [
        {
          ...mockLeaveData.items[0],
          createdAt: new Date(nowMs - 12 * 60 * 60 * 1000).toISOString(),
          slaDueAt: new Date(nowMs + 150 * 60 * 1000).toISOString(),
          updatedAt: new Date(nowMs).toISOString(),
        },
        {
          ...mockLeaveData.items[1],
          createdAt: new Date(nowMs - 190 * 60 * 1000).toISOString(),
          slaDueAt: new Date(nowMs - 10 * 60 * 1000).toISOString(),
          updatedAt: new Date(nowMs).toISOString(),
        },
      ],
    }

    vi.mocked(driverApi.getLeaveRequests).mockResolvedValue(timedLeaveData)

    render(
      <QueryClientProvider client={queryClient}>
        <DailyAvailabilityTable />
      </QueryClientProvider>
    )

    // Verify drivers render
    expect(await screen.findByText('Anil Kumar')).toBeInTheDocument()
    expect(screen.getByText('Sunil Menon')).toBeInTheDocument()

    // The overnight request is still within operating-hours SLA.
    expect(screen.getByText(/remaining/i)).toBeInTheDocument()

    expect(screen.getByText(/^Overdue$/i)).toBeInTheDocument()
    expect(screen.queryByText(/ESCALATED TO HEAD/i)).not.toBeInTheDocument()
  })

  it('allows Lead/Head to see escalated leave with read-only access', async () => {
    const admin = useAuthStore.getState().admin!
    useAuthStore.setState({ admin: { ...admin, role: 'LEAD_HEAD' } })
    vi.mocked(driverApi.getLeaveRequests).mockResolvedValue({
      ...mockLeaveData,
      items: [{ ...mockLeaveData.items[1], escalatedAt: new Date().toISOString() }],
    })

    render(<QueryClientProvider client={queryClient}><DailyAvailabilityTable /></QueryClientProvider>)

    expect(await screen.findByText(/Escalated to Head/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Approve$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Configure Schedule/i })).not.toBeInTheDocument()
  })

  it('allows approving a pending driver leave request', async () => {
    const user = userEvent.setup()
    vi.mocked(driverApi.getLeaveRequests).mockResolvedValue(mockLeaveData)
    vi.mocked(driverApi.reviewLeaveRequest).mockResolvedValue({
      ...mockLeaveData.items[0],
      requestStatus: 'APPROVED',
    })

    render(
      <QueryClientProvider client={queryClient}>
        <DailyAvailabilityTable />
      </QueryClientProvider>
    )

    expect(await screen.findByText('Anil Kumar')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Actions for Anil Kumar' }))
    await user.click(screen.getByRole('button', { name: /^Approve$/i }))

    expect(driverApi.reviewLeaveRequest).toHaveBeenCalledWith(
      'req-1',
      expect.objectContaining({ action: 'APPROVE' })
    )
  })

  it('allows rejecting a driver leave request with custom reason', async () => {
    const user = userEvent.setup()
    vi.mocked(driverApi.getLeaveRequests).mockResolvedValue(mockLeaveData)
    vi.mocked(driverApi.reviewLeaveRequest).mockResolvedValue({
      ...mockLeaveData.items[0],
      requestStatus: 'REJECTED',
    })

    render(
      <QueryClientProvider client={queryClient}>
        <DailyAvailabilityTable />
      </QueryClientProvider>
    )

    expect(await screen.findByText('Anil Kumar')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Actions for Anil Kumar' }))
    await user.click(screen.getByRole('button', { name: /^Reject$/i }))

    expect(screen.getByText(/Reject Driver Leave Request/i)).toBeInTheDocument()

    const textarea = screen.getByPlaceholderText(/Critical order volume/i)
    await user.type(textarea, 'High delivery volume scheduled for Ernakulam hub')

    const confirmBtn = screen.getByRole('button', { name: /Confirm Rejection/i })
    await user.click(confirmBtn)

    expect(driverApi.reviewLeaveRequest).toHaveBeenCalledWith(
      'req-1',
      expect.objectContaining({
        action: 'REJECT',
        reviewReason: 'High delivery volume scheduled for Ernakulam hub',
      })
    )
  })
})
