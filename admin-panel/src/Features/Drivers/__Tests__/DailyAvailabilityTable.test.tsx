import { describe, it, expect, vi, beforeEach } from 'vitest'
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
        createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(), // 30 mins ago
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
        createdAt: new Date(Date.now() - 190 * 60 * 1000).toISOString(), // 190 mins ago (> 3 hours)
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
    vi.mocked(driverApi.getLeaveRequests).mockResolvedValue(mockLeaveData)

    render(
      <QueryClientProvider client={queryClient}>
        <DailyAvailabilityTable />
      </QueryClientProvider>
    )

    // Verify drivers render
    expect(await screen.findByText('Anil Kumar')).toBeInTheDocument()
    expect(screen.getByText('Sunil Menon')).toBeInTheDocument()

    // req-1 is 30 mins old -> ~2h 30m remaining
    expect(screen.getByText(/remaining/i)).toBeInTheDocument()

    // req-2 is 190 mins old -> SLA breached / escalated
    expect(screen.getByText(/SLA BREACHED • ESCALATED/i)).toBeInTheDocument()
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

    const approveButtons = screen.getAllByRole('button', { name: /^Approve$/i })
    await user.click(approveButtons[0])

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

    const rejectButtons = screen.getAllByRole('button', { name: /^Reject$/i })
    await user.click(rejectButtons[0])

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
