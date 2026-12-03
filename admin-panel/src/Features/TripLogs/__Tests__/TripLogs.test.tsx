import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { TripActivityTimeline } from '../Components/TripActivityTimeline'
import { tripLogsApi } from '../Api/TripLogsApi'
import { hasPermission } from '@/Features/Auth/Utils/Permissions'
import type { TripTimelineResponse } from '../Types'

vi.mock('../Api/TripLogsApi', () => ({
  tripLogsApi: {
    getTripTimeline: vi.fn(),
  },
}))

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

const mockTimelineResponse: TripTimelineResponse = {
  trip: {
    id: 'trip-1',
    code: 'TRP-20261127-1001',
    company: 'Acme Logistics',
    status: 'ASSIGNED',
    pickupRegionId: 'reg-1',
    createdAt: '2026-11-27T04:00:00.000Z',
  },
  logs: [
    {
      id: 'log-0',
      tripId: 'trip-1',
      tripCode: 'TRP-20261127-1001',
      company: 'Acme Logistics',
      pickupRegionId: 'reg-1',
      eventType: 'TRIP_CREATED',
      category: 'DISPATCH',
      actor: {
        type: 'ADMIN',
        userId: 'admin-2',
        name: 'Priya Ops',
        role: 'OPERATIONS_EXECUTIVE',
      },
      fromDriver: null,
      toDriver: {
        id: 'drv-1',
        driverCode: 'DRV-001',
        fullName: 'Ramesh Kumar',
        phone: '9876543210',
      },
      summary: 'Trip TRP-20261127-1001 created and assigned to Ramesh Kumar',
      reason: null,
      metadata: {},
      isSynthesized: false,
      createdAt: '2026-11-27T04:00:00.000Z',
    },
    {
      id: 'log-1',
      tripId: 'trip-1',
      tripCode: 'TRP-20261127-1001',
      company: 'Acme Logistics',
      pickupRegionId: 'reg-1',
      eventType: 'DRIVER_REASSIGNED',
      category: 'ASSIGNMENT',
      actor: {
        type: 'ADMIN',
        userId: 'admin-1',
        name: 'Vikram Lead',
        role: 'LEAD_HEAD',
      },
      fromDriver: {
        id: 'drv-1',
        driverCode: 'DRV-001',
        fullName: 'Ramesh Kumar',
        phone: '9876543210',
      },
      toDriver: {
        id: 'drv-2',
        driverCode: 'DRV-002',
        fullName: 'Suresh Nair',
        phone: '9876543211',
      },
      summary: 'Driver reassigned to Suresh Nair',
      reason: 'Vehicle breakdown near hub',
      metadata: {},
      isSynthesized: false,
      createdAt: '2026-11-27T06:00:00.000Z',
    },
  ],
}

describe('Trip Activity Timeline & RBAC', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(tripLogsApi.getTripTimeline).mockResolvedValue(mockTimelineResponse)
  })

  it('enforces trip_logs:view RBAC permissions', () => {
    expect(hasPermission('SUPER_ADMIN', 'trip_logs:view')).toBe(true)
    expect(hasPermission('ADMIN', 'trip_logs:view')).toBe(true)
    expect(hasPermission('OPERATIONS_EXECUTIVE', 'trip_logs:view')).toBe(true)
    expect(hasPermission('ACCOUNTS', 'trip_logs:view')).toBe(true)
    expect(hasPermission('LEAD_HEAD', 'trip_logs:view')).toBe(true)
    expect(hasPermission('HR', 'trip_logs:view')).toBe(false)
  })

  it('renders TripActivityTimeline with driver handoffs and actor details', async () => {
    renderWithProviders(<TripActivityTimeline tripId="trip-1" />)

    expect(
      await screen.findByText('Trip TRP-20261127-1001 created and assigned to Ramesh Kumar'),
    ).toBeInTheDocument()
    expect(screen.getByText('Driver reassigned to Suresh Nair')).toBeInTheDocument()
    expect(screen.getByText(/Vikram Lead/)).toBeInTheDocument()
  })

  it('shows error state with retry button when timeline API fails', async () => {
    vi.mocked(tripLogsApi.getTripTimeline).mockRejectedValueOnce(new Error('Network timeout'))
    renderWithProviders(<TripActivityTimeline tripId="trip-1" />)

    expect(await screen.findByText('Failed to load trip activity logs')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})
