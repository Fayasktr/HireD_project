import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { TripDetailDrawer } from '../Components/TripDetailDrawer'
import { TripOdometerVerificationCard } from '../Components/TripOdometerVerificationCard'
import { ResolveOdometerModal } from '../Components/ResolveOdometerModal'
import { TripsPage } from '../Pages/TripsPage'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { toast } from '@/Store/UseToastStore'
import type { Trip } from '../Types'

vi.mock('@/Store/UseToastStore', () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    edit: vi.fn(),
    error: vi.fn(),
  },
}))

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
}

function renderWithClient(ui: React.ReactElement) {
  const queryClient = createTestQueryClient()
  return {
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>
    ),
    queryClient,
  }
}

describe('Odometer vs. GPS Distance Variance Review Desk (Workstream 4: FR-601 to FR-610, FR-904)', () => {
  const mockTripWithHeldVariance: Trip = {
    id: 'trip-101',
    tripCode: 'TRP-1001',
    clientName: 'Malabar Seafood Exporters',
    contactPersonName: 'Faizal Rahman',
    contactPersonPhone: '9847112233',
    pickupAddress: 'Willingdon Island Wharf 4, Kochi Port, Kochi',
    pickupLatitude: 9.9658,
    pickupLongitude: 76.2731,
    dropAddress: 'Cochin International Airport Cargo Terminal',
    dropLatitude: 10.1518,
    dropLongitude: 76.4019,
    scheduledDatetime: '2026-10-23T09:30:00.000Z',
    vehicleType: 'SUV/MUV',
    tripAmount: 2450.0,
    driverSplitPercent: 70.0,
    driverShareAmount: 1715.0,
    companyShareAmount: 735.0,
    status: 'COMPLETED',
    otpCode: '492817',
    driverId: 'drv-101',
    driverName: 'Sunil Kulkarni',
    driverPhone: '9842308819',
    createdAt: '2026-10-22T08:00:00.000Z',
    updatedAt: '2026-10-22T08:15:00.000Z',
  }

  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      admin: {
        id: 'admin-ops-1',
        name: 'Operations Admin',
        email: 'ops@hired.com',
        role: 'ADMIN',
        isSuperAdmin: false,
      },
    })
  })

  it('renders odometer evidence in TripDetailDrawer including start/end readings, distance comparison, and variance status', async () => {
    renderWithClient(
      <TripDetailDrawer
        trip={mockTripWithHeldVariance}
        isOpen={true}
        onClose={vi.fn()}
        onAssignDriver={vi.fn()}
      />
    )

    // Section title
    expect(
      await screen.findByRole('heading', { name: /Distance Verification & Odometer/i }, { timeout: 5_000 })
    ).toBeInTheDocument()

    // Start & End readings
    expect(await screen.findByText(/12,400 km/i)).toBeInTheDocument()
    expect(await screen.findByText(/12,455 km/i)).toBeInTheDocument()

    // Odometer vs GPS distances
    expect(await screen.findByText(/55.0 km/i)).toBeInTheDocument()
    expect(await screen.findByText(/42.0 km/i)).toBeInTheDocument()

    // Variance percentage (> 10% SLA)
    expect(await screen.findByText(/23.6%/i)).toBeInTheDocument()

    // Driver explanation
    expect(
      await screen.findByText(/Highway flyover closure required 13km detour via service road/i)
    ).toBeInTheDocument()
  })

  it('shows Payout Held for Review banner and Resolve Distance Variance button when isDiscrepancyHeld is true', async () => {
    renderWithClient(
      <TripDetailDrawer
        trip={mockTripWithHeldVariance}
        isOpen={true}
        onClose={vi.fn()}
        onAssignDriver={vi.fn()}
      />
    )

    // Held status badges
    expect(await screen.findByText(/Payout Held for Review/i)).toBeInTheDocument()
    expect(
      await screen.findByText(/Distance Variance Exceeds SLA Threshold/i)
    ).toBeInTheDocument()

    // Action button
    const resolveButton = await screen.findByRole('button', {
      name: /Resolve Distance Variance/i,
    })
    expect(resolveButton).toBeInTheDocument()
  })

  it('opens ResolveOdometerModal and resolves variance with ACCEPT action and mandatory audit notes', async () => {
    const user = userEvent.setup()
    const handleClose = vi.fn()
    const handleSuccess = vi.fn()

    renderWithClient(
      <ResolveOdometerModal
        tripId="trip-101"
        tripCode="TRP-1001"
        driverName="Sunil Kulkarni"
        odometerDistanceKm={55}
        gpsDistanceKm={42}
        discrepancyPercent={23.64}
        driverExplanation="Highway flyover closure required 13km detour"
        isOpen={true}
        onClose={handleClose}
        onSuccess={handleSuccess}
      />
    )

    expect(
      screen.getByRole('heading', { name: /Resolve Distance Variance/i })
    ).toBeInTheDocument()

    // Check ACCEPT is selected by default
    expect(screen.getByText(/Accept Odometer/i)).toBeInTheDocument()

    // Fill mandatory resolution notes (>= 5 chars)
    const notesInput = screen.getByLabelText(/Resolution Audit Notes/i)
    await user.type(notesInput, 'Verified highway flyover traffic detour with highway patrol.')

    // Submit resolution
    const confirmButton = screen.getByRole('button', { name: /Confirm & Release Hold/i })
    await user.click(confirmButton)

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Odometer reading accepted and payout hold released/i)
      )
      expect(handleSuccess).toHaveBeenCalled()
      expect(handleClose).toHaveBeenCalled()
    })
  })

  it('shows trip readings without a resolve action when the verification record is missing', async () => {
    server.use(http.get('/api/v1/staff/odometer/:tripId', () => new HttpResponse(null, { status: 404 })))
    const { queryClient } = renderWithClient(
      <TripOdometerVerificationCard trip={{
        ...mockTripWithHeldVariance,
        startOdometerReading: 12400,
        endOdometerReading: 12455,
        evidence: { discrepancyPercent: 23.64 } as Trip['evidence'],
      }} />
    )

    await waitFor(() => {
      expect(queryClient.getQueryState(['trip-odometer', 'verification', 'trip-101'])?.status).toBe('error')
    })
    expect(screen.getByText('Evidence Recorded')).toBeInTheDocument()
    expect(screen.getByText('12,400 km')).toBeInTheDocument()
    expect(screen.getByText('23.6%')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Resolve Distance Variance/i })).not.toBeInTheDocument()
  })

  it('resolves variance with ADJUST action after validating authorized distance input', async () => {
    const user = userEvent.setup()
    const handleClose = vi.fn()
    const handleSuccess = vi.fn()

    renderWithClient(
      <ResolveOdometerModal
        tripId="trip-101"
        tripCode="TRP-1001"
        driverName="Sunil Kulkarni"
        odometerDistanceKm={55}
        gpsDistanceKm={42}
        discrepancyPercent={23.64}
        driverExplanation="Highway flyover closure required 13km detour"
        isOpen={true}
        onClose={handleClose}
        onSuccess={handleSuccess}
      />
    )

    // Switch to ADJUST action
    const adjustButton = screen.getByRole('button', { name: /Adjust Distance/i })
    await user.click(adjustButton)

    // Authorized distance input appears
    const distanceInput = screen.getByLabelText(/Authorized Distance \(km\)/i)
    await user.clear(distanceInput)
    await user.type(distanceInput, '45.0')

    // Enter notes
    const notesInput = screen.getByLabelText(/Resolution Audit Notes/i)
    await user.type(notesInput, 'Adjusted distance to 45km per approved highway detour corridor.')

    // Submit
    const confirmButton = screen.getByRole('button', { name: /Confirm & Release Hold/i })
    await user.click(confirmButton)

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(
        expect.stringMatching(/Distance adjusted to 45 km and payout hold released/i)
      )
      expect(handleSuccess).toHaveBeenCalled()
      expect(handleClose).toHaveBeenCalled()
    })
  })

  it('validates resolution notes minimum length and prevents submission if too short', async () => {
    const user = userEvent.setup()

    renderWithClient(
      <ResolveOdometerModal
        tripId="trip-101"
        tripCode="TRP-1001"
        driverName="Sunil Kulkarni"
        odometerDistanceKm={55}
        gpsDistanceKm={42}
        discrepancyPercent={23.64}
        driverExplanation="Highway detour"
        isOpen={true}
        onClose={vi.fn()}
      />
    )

    // Type notes with less than 5 characters
    const notesInput = screen.getByLabelText(/Resolution Audit Notes/i)
    await user.type(notesInput, 'ok')

    const confirmButton = screen.getByRole('button', { name: /Confirm & Release Hold/i })
    await user.click(confirmButton)

    expect(
      screen.getByText(/Resolution notes are mandatory and must be at least 5 characters/i)
    ).toBeInTheDocument()
    expect(toast.success).not.toHaveBeenCalled()
  })

  it('renders Variance Holds tab on TripsPage, displays held variance list with badge, and allows opening resolution modal', async () => {
    const user = userEvent.setup()
    renderWithClient(<TripsPage />)

    // Open Filters drawer and select Variance Holds
    await user.click(await screen.findByRole('button', { name: /Filters/i }))
    const varianceOption = await screen.findByRole('button', { name: /Variance Holds/i })
    expect(varianceOption).toBeInTheDocument()

    await user.click(varianceOption)
    await user.click(screen.getByRole('button', { name: /^Apply$/i }))

    // Held list renders
    expect(await screen.findByTestId('variance-holds-list')).toBeInTheDocument()
    expect(await screen.findByText(/TRP-1001/i)).toBeInTheDocument()
    expect(await screen.findByText(/Payout Held \(> 10% SLA\)/i)).toBeInTheDocument()
    expect(await screen.findByText(/Variance: \+23.6%/i)).toBeInTheDocument()

    // Click Resolve Variance button from table
    const resolveButtons = screen.getAllByRole('button', { name: /Resolve Variance/i })
    await user.click(resolveButtons[0])

    // Resolve modal opens
    expect(
      await screen.findByRole('heading', { name: /Resolve Distance Variance/i })
    ).toBeInTheDocument()
  })

  it('hides Resolve Distance Variance button for unauthorized roles (e.g., HR)', async () => {
    // Set non-operational role HR
    useAuthStore.setState({
      admin: {
        id: 'admin-hr-1',
        name: 'HR Manager',
        email: 'hr@hired.com',
        role: 'HR',
        isSuperAdmin: false,
      },
    })

    renderWithClient(
      <TripDetailDrawer
        trip={mockTripWithHeldVariance}
        isOpen={true}
        onClose={vi.fn()}
        onAssignDriver={vi.fn()}
      />
    )

    // Odometer section is visible (read-only)
    expect(
      await screen.findByRole('heading', { name: /Distance Verification & Odometer/i })
    ).toBeInTheDocument()

    // Resolve button should NOT be rendered for HR
    expect(
      screen.queryByRole('button', { name: /Resolve Distance Variance/i })
    ).not.toBeInTheDocument()
  })
})
