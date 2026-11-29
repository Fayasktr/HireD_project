import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { TripLogsPage } from '../Pages/TripLogsPage'
import { tripLogsApi } from '../Api/TripLogsApi'
import { tripsApi } from '@/Features/Trips/Api/TripsApi'
import { hasPermission } from '@/Features/Auth/Utils/Permissions'
import type { Trip } from '@/Features/Trips/Types'
import type { TripLogsListResponse, TripTimelineResponse } from '../Types'

vi.mock('../Api/TripLogsApi', () => ({
  tripLogsApi: {
    getTripLogs: vi.fn(),
    getTripTimeline: vi.fn(),
    exportTripLogsCsv: vi.fn(),
  },
}))

vi.mock('@/Features/Trips/Api/TripsApi', () => ({
  tripsApi: {
    getTripById: vi.fn(),
  },
}))

vi.mock('@/Hooks/UseActiveRegions', () => ({
  useActiveRegions: () => ({ activeRegions: [], availableRegions: [] }),
}))

vi.mock('@/Features/Regions/Hooks/UseRegionQueries', () => ({
  useRegionsQuery: () => ({ data: { items: [] } }),
}))

vi.mock('@/Features/Auth/Store/AuthStore', () => ({
  useAuthStore: (selector: (s: { admin: { id: string; role: string; isSuperAdmin: boolean } }) => unknown) =>
    selector({ admin: { id: 'admin-1', role: 'SUPER_ADMIN', isSuperAdmin: true } }),
}))

vi.mock('@/Features/Trips/Components/TripOdometerVerificationCard', () => ({
  TripOdometerVerificationCard: () => <div data-testid="odometer-card" />,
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

const mockLogsResponse: TripLogsListResponse = {
  logs: [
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
  pagination: {
    page: 1,
    limit: 25,
    total: 1,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  },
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
    ...mockLogsResponse.logs,
  ],
}

const mockTrip: Trip = {
  id: 'trip-1',
  tripCode: 'TRP-20261127-1001',
  clientName: 'Acme Logistics',
  contactPersonName: 'Anita',
  contactPersonPhone: '9876500000',
  pickupAddress: 'Hub A',
  pickupLatitude: 12.97,
  pickupLongitude: 77.59,
  dropAddress: 'Warehouse B',
  dropLatitude: 13.02,
  dropLongitude: 77.64,
  scheduledDatetime: '2026-11-27T08:00:00.000Z',
  vehicleType: 'Car',
  transmission: 'MANUAL',
  tripAmount: 1500,
  driverSplitPercent: 70,
  driverShareAmount: 1050,
  companyShareAmount: 450,
  status: 'ASSIGNED',
  otpCode: '123456',
  driverId: 'drv-2',
  driverName: 'Suresh Nair',
  driverPhone: '9876543211',
  createdAt: '2026-11-27T04:00:00.000Z',
  updatedAt: '2026-11-27T06:00:00.000Z',
}

describe('Trip Logs Feature & RBAC', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(tripLogsApi.getTripLogs).mockResolvedValue(mockLogsResponse)
    vi.mocked(tripLogsApi.getTripTimeline).mockResolvedValue(mockTimelineResponse)
    vi.mocked(tripsApi.getTripById).mockResolvedValue(mockTrip)
  })

  it('enforces trip_logs:view RBAC permissions', () => {
    expect(hasPermission('SUPER_ADMIN', 'trip_logs:view')).toBe(true)
    expect(hasPermission('ADMIN', 'trip_logs:view')).toBe(true)
    expect(hasPermission('OPERATIONS_EXECUTIVE', 'trip_logs:view')).toBe(true)
    expect(hasPermission('ACCOUNTS', 'trip_logs:view')).toBe(true)
    expect(hasPermission('LEAD_HEAD', 'trip_logs:view')).toBe(true)
    expect(hasPermission('HR', 'trip_logs:view')).toBe(false)
  })

  it('renders trip logs table, filters by category, and opens TripDetailDrawer on Activity Log tab', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TripLogsPage />)

    expect(await screen.findByText('TRP-20261127-1001')).toBeInTheDocument()
    expect(screen.getByText('Driver reassigned to Suresh Nair')).toBeInTheDocument()
    expect(screen.getByText(/Vikram Lead/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Assignments & Reassignments' }))
    await waitFor(() => {
      expect(tripLogsApi.getTripLogs).toHaveBeenCalledWith(
        expect.objectContaining({ category: 'ASSIGNMENT' }),
      )
    })

    await user.click(screen.getByRole('button', { name: 'View Timeline' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(
      await screen.findByText('Trip TRP-20261127-1001 created and assigned to Ramesh Kumar'),
    ).toBeInTheDocument()
  })

  it('shows error state with retry button when API fails', async () => {
    vi.mocked(tripLogsApi.getTripLogs).mockRejectedValueOnce(new Error('Network timeout'))
    renderWithProviders(<TripLogsPage />)

    expect(await screen.findByText('Unable to load trip logs')).toBeInTheDocument()
    expect(screen.getByText('Network timeout')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('links trip code badge directly to the trip detail page without opening timeline drawer', async () => {
    const user = userEvent.setup()
    renderWithProviders(<TripLogsPage />)

    const tripLink = await screen.findByRole('link', { name: /TRP-20261127-1001/i })
    expect(tripLink).toHaveAttribute('href', '/trips/trip-1')

    await user.click(tripLink)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
