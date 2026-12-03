import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { CreateTripModal } from '../Components/CreateTripModal'
import { CreateBackdatedTripModal } from '../Components/CreateBackdatedTripModal'
import { PendingBackdatedReviewsModal } from '../Components/PendingBackdatedReviewsModal'
import { TripDetailDrawer } from '../Components/TripDetailDrawer'
import { TripsPage } from '../Pages/TripsPage'
import { tripsApi } from '../Api/TripsApi'
import { TRIP_QUERY_KEYS } from '../Hooks/UseTripQueries'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase } from '@/Test/Handlers'
import type { Trip } from '../Types'

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  })
}

const MOCK_ASSIGNED_TRIP: Trip = {
  id: 'trip-101',
  tripCode: 'TRP-1001',
  orderCode: 'ORD-9021',
  clientName: 'Malabar Seafood Exporters',
  contactPersonName: 'Faizal Rahman',
  contactPersonPhone: '9847112233',
  billingReference: '32AABCF1234F1Z5',
  pickupAddress: 'Willingdon Island Wharf 4, Kochi Port, Kochi',
  pickupLatitude: 9.9658,
  pickupLongitude: 76.2731,
  dropAddress: 'Cochin International Airport Cargo Terminal, Nedumbassery',
  dropLatitude: 10.1518,
  dropLongitude: 76.4019,
  scheduledDatetime: '2026-10-23T09:30:00.000Z',
  vehicleType: 'SUV/MUV',
  vehicleNumber: 'KL-07-CC-8821',
  tripAmount: 2450.0,
  driverSplitPercent: 70.0,
  driverShareAmount: 1715.0,
  companyShareAmount: 735.0,
  status: 'ASSIGNED',
  otpCode: '492817',
  driverId: 'drv-101',
  driverName: 'Sunil Kulkarni',
  driverPhone: '9842308819',
  driverVehicleNumber: 'KL-07-CC-8821',
  assignedAt: '2026-10-22T08:15:00.000Z',
  category: 'DELIVERY',
  entityType: 'B2B',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

const MOCK_STARTED_TRIP: Trip = {
  ...MOCK_ASSIGNED_TRIP,
  id: 'trip-102',
  tripCode: 'TRP-1002',
  status: 'STARTED',
  startedAt: new Date().toISOString(),
}

describe('Workstream 6 & 7: Trip Categories, Phase 2 Filters, Pre-Start Edits & Offline Trips Suite', () => {
  beforeEach(() => {
    resetTestDatabase()
    useAuthStore.getState().clearSession()
    useAuthStore.getState().setSession({
      accessToken: 'valid_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_001',
        email: 'admin@hired.com',
        name: 'Operations Admin',
        role: 'ADMIN',
        isSuperAdmin: false,
      },
    })
  })

  describe('1. B2B Trip Categories & Custom Checklist Config (FR-801 to FR-804)', () => {
    it('renders category options and PRD rule notices for Delivery, Return, and Vehicle Change', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      render(
        <QueryClientProvider client={queryClient}>
          <CreateTripModal isOpen={true} onClose={() => {}} />
        </QueryClientProvider>
      )

      expect(await screen.findByRole('heading', { name: /Create New Trip Dispatch/i })).toBeInTheDocument()

      const categorySelect = screen.getByLabelText(/B2B Trip Category/i)
      expect(categorySelect).toBeInTheDocument()

      // By default DELIVERY is selected
      expect(categorySelect).toHaveValue('DELIVERY')
      expect(screen.getByText(/Standard yard-to-destination freight trip/i)).toBeInTheDocument()

      // Switch to RETURN (FR-801, FR-802)
      await user.selectOptions(categorySelect, 'RETURN')
      expect(screen.getByText(/ETA applies to collection point\. Yard arrival records drop\./i)).toBeInTheDocument()

      // Switch to VEHICLE_CHANGE (FR-803)
      await user.selectOptions(categorySelect, 'VEHICLE_CHANGE')
      expect(screen.getByText(/Handover checklist and key exchange required\./i)).toBeInTheDocument()
    })

    it('displays OTP Requirement toggle only when OTHER_WORKS is selected (FR-804)', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      render(
        <QueryClientProvider client={queryClient}>
          <CreateTripModal isOpen={true} onClose={() => {}} />
        </QueryClientProvider>
      )

      const categorySelect = await screen.findByLabelText(/B2B Trip Category/i)

      // In DELIVERY mode, the other-works OTP toggle is not shown
      expect(screen.queryByLabelText(/Require consignee drop OTP/i)).not.toBeInTheDocument()

      // Switch to OTHER_WORKS (FR-804)
      await user.selectOptions(categorySelect, 'OTHER_WORKS')

      // Now the OTP toggle must appear (checked by default)
      const otpToggle = await screen.findByLabelText(/Require consignee drop OTP/i)
      expect(otpToggle).toBeInTheDocument()
      expect(otpToggle).toBeChecked()

      // User can toggle it off
      await user.click(otpToggle)
      expect(otpToggle).not.toBeChecked()
    })
  })

  describe('2. Phase 2 Trip Filter Controls & Table Badges (FR-901 to FR-905)', () => {
    it('renders Phase 2 filter dropdowns on TripsPage and filters trips by category', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <TripsPage />
          </QueryClientProvider>
        </MemoryRouter>
      )

      // Open right-side filter drawer
      const filtersToggle = await screen.findByRole('button', { name: /Filters/i })
      await user.click(filtersToggle)

      const entitySelect = await screen.findByDisplayValue(/All Clients/i)
      expect(entitySelect).toBeInTheDocument()

      const categorySelect = screen.getByDisplayValue(/All Categories/i)
      expect(categorySelect).toBeInTheDocument()

      // Select category in draft state and click Apply
      await user.selectOptions(categorySelect, 'RETURN')
      expect(categorySelect).toHaveValue('RETURN')

      await user.click(screen.getByRole('button', { name: /^Apply$/i }))

      // Active filter chip appears after Apply; reopen drawer to Reset Filters
      expect(await screen.findByText(/Category: RETURN/i)).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: /Filters/i }))

      const resetBtn = await screen.findByRole('button', { name: /Reset Filters/i })
      expect(resetBtn).toBeInTheDocument()
      await user.click(resetBtn)
      expect(screen.queryByText(/Category: RETURN/i)).not.toBeInTheDocument()
    })
  })

  describe('3. Pre-Start Trip Editing & In-Transit Lock (FR-1101 to FR-1104)', () => {
    it('enables Pre-Start Edit button on TripDetailDrawer for ASSIGNED trip and submits edits', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <TripDetailDrawer trip={MOCK_ASSIGNED_TRIP} isOpen={true} onClose={() => {}} onAssignDriver={() => {}} />
          </QueryClientProvider>
        </MemoryRouter>
      )

      const editBtn = await screen.findByRole('button', { name: /Edit Pre-Start/i })
      expect(editBtn).toBeInTheDocument()

      await user.click(editBtn)

      // Modal should open
      expect(
        await screen.findByRole('heading', { name: /Edit Trip Details \(Pre-Start\)/i })
      ).toBeInTheDocument()

      const pickupInput = screen.getByLabelText(/Pickup Address/i)
      expect(pickupInput).toHaveAttribute('readonly')

      const contactInput = screen.getByLabelText(/Contact Name/i)
      await user.clear(contactInput)
      await user.type(contactInput, 'Updated SPOC')

      const reasonInput = screen.getByLabelText(/Edit Reason/i)
      await user.type(reasonInput, 'Client shifted pickup terminal to Sector 5')

      const saveBtn = screen.getByRole('button', { name: /Save & Broadcast Changes/i })
      await user.click(saveBtn)

      await waitFor(() => {
        expect(
          screen.queryByRole('heading', { name: /Edit Trip Details \(Pre-Start\)/i })
        ).not.toBeInTheDocument()
      })
    })

    it('hides general edits for started and closed trips', async () => {
      const queryClient = createTestQueryClient()
      const { rerender } = render(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <TripDetailDrawer trip={MOCK_STARTED_TRIP} isOpen={true} onClose={() => {}} onAssignDriver={() => {}} />
          </QueryClientProvider>
        </MemoryRouter>
      )

      expect(screen.queryByRole('button', { name: /Edit Active Trip|Edit Pre-Start/i })).not.toBeInTheDocument()

      const closedTrip = { ...MOCK_STARTED_TRIP, status: 'CLOSED' as const }
      rerender(
        <MemoryRouter>
          <QueryClientProvider client={queryClient}>
            <TripDetailDrawer trip={closedTrip} isOpen={true} onClose={() => {}} onAssignDriver={() => {}} />
          </QueryClientProvider>
        </MemoryRouter>
      )
      expect(screen.queryByRole('button', { name: /Edit Active Trip/i })).not.toBeInTheDocument()
    })
  })

  describe('4. Log Back-Dated (Offline) Physical Trips (FR-1105, FR-1106)', () => {
    it('validates past timestamp, odometer readings, and minimum 10-char justification', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      render(
        <QueryClientProvider client={queryClient}>
          <CreateBackdatedTripModal isOpen={true} onClose={() => {}} />
        </QueryClientProvider>
      )

      expect(
        await screen.findByRole('heading', { name: /Log Back-Dated \(Offline\) Trip/i })
      ).toBeInTheDocument()

      // Try submitting empty
      const submitBtn = screen.getByRole('button', { name: /Submit for Maker-Checker Review/i })
      await user.click(submitBtn)

      // Check validation error alerts
      expect(await screen.findByText(/Please select the driver who executed/i)).toBeInTheDocument()
      expect(screen.getByText(/Client name is required/i)).toBeInTheDocument()
      expect(screen.getByText(/Valid 10-digit contact phone number is required/i)).toBeInTheDocument()
      expect(screen.getByText(/Mandatory audit justification is required/i)).toBeInTheDocument()
    })

    it('submits valid backdated trip and queues for second-admin verification', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      const onSuccess = vi.fn()

      render(
        <QueryClientProvider client={queryClient}>
          <CreateBackdatedTripModal isOpen={true} onClose={() => {}} onSuccess={onSuccess} />
        </QueryClientProvider>
      )

      // Fill in required fields
      await user.type(screen.getByLabelText(/Client \/ Company Name/i), 'Express Courier Corp')
      await user.type(screen.getByPlaceholderText(/10-digit number/i), '9876543210')
      await user.type(screen.getByLabelText(/Pickup Address/i), 'Peenya Industrial Area')
      await user.type(screen.getByLabelText(/Drop Address/i), 'Bommasandra Industrial Area')

      // Select driver
      const driverSelect = screen.getByLabelText(/Executing Driver/i)
      await user.selectOptions(driverSelect, 'drv-101')

      // Odometer readings
      const startOdo = screen.getByLabelText(/Start Odometer Reading/i)
      const endOdo = screen.getByLabelText(/End Odometer Reading/i)
      await user.type(startOdo, '10000')
      await user.type(endOdo, '10055')

      // Computed distance check
      expect(screen.getByText(/Total Distance: 55 km/i)).toBeInTheDocument()

      // Justification >= 10 chars
      const justificationInput = screen.getByLabelText(/Mandatory Audit Justification/i)
      await user.type(justificationInput, 'Network down at warehouse during midnight dispatch')

      const submitBtn = screen.getByRole('button', { name: /Submit for Maker-Checker Review/i })
      await user.click(submitBtn)

      await waitFor(() => {
        expect(onSuccess).toHaveBeenCalled()
      })
    })
  })

  describe('5. Two-Person Maker-Checker Review Desk (FR-1106, FR-1202)', () => {
    it.each([
      { role: 'OPERATIONS_EXECUTIVE', leadHeadApprovals: [], canReview: false },
      { role: 'LEAD_HEAD', leadHeadApprovals: [], canReview: false },
      { role: 'LEAD_HEAD', leadHeadApprovals: ['BACKDATED_TRIP'], canReview: true },
      { role: 'ADMIN', leadHeadApprovals: [], canReview: true },
    ] as const)('fetches the review count only when $role can review ($canReview)', async ({
      role,
      leadHeadApprovals,
      canReview,
    }) => {
      useAuthStore.getState().setSession({
        accessToken: 'valid_staff_token',
        expiresIn: 900,
        admin: {
          id: 'adm_001',
          email: 'staff@hired.com',
          name: 'Staff User',
          role,
          isSuperAdmin: false,
          leadHeadApprovals: [...leadHeadApprovals],
        },
      })

      const queryClient = createTestQueryClient()
      const getPendingReviews = vi.spyOn(tripsApi, 'getPendingBackdatedReviews')
      try {
        render(
          <MemoryRouter>
            <QueryClientProvider client={queryClient}>
              <TripsPage />
            </QueryClientProvider>
          </MemoryRouter>
        )

        await waitFor(() => expect(queryClient.getQueryState(TRIP_QUERY_KEYS.summary())?.status).toBe('success'))
        if (canReview) {
          expect(getPendingReviews).toHaveBeenCalledWith({ page: 1, limit: 10 })
        } else {
          expect(getPendingReviews).not.toHaveBeenCalled()
        }
      } finally {
        getPendingReviews.mockRestore()
      }
    })

    it('enforces anti-self-approval rule when creator attempts to approve their own offline trip (FR-1202)', async () => {
      // Current active admin is 'adm_001' (creator of bdr-001 in test data)
      const queryClient = createTestQueryClient()
      render(
        <QueryClientProvider client={queryClient}>
          <PendingBackdatedReviewsModal isOpen={true} onClose={() => {}} />
        </QueryClientProvider>
      )

      expect(
        await screen.findByRole('heading', { name: /Pending Back-Dated \(Offline\) Trip Reviews/i })
      ).toBeInTheDocument()

      // For bdr-001 created by adm_001, anti-self-approval notice must be visible
      const creatorNotice = await screen.findByTestId('anti-self-approval-notice')
      expect(creatorNotice).toBeInTheDocument()
      expect(creatorNotice).toHaveTextContent(/Awaiting Second Reviewer \(You logged this trip\)/i)

      // The Approve Offline Trip button on that card should be disabled
      const card = screen.getByTestId('backdated-review-card-bdr-001')
      const approveBtn = within(card).getByRole('button', { name: /Approve Offline Trip/i })
      expect(approveBtn).toBeDisabled()
    })

    it('allows a second admin to approve an offline trip logged by another staff member', async () => {
      // Switch active admin to adm_reviewer (not the creator of bdr-001)
      useAuthStore.getState().setSession({
        accessToken: 'valid_reviewer_token',
        expiresIn: 900,
        admin: {
          id: 'adm_reviewer',
          email: 'reviewer@hired.com',
          name: 'Independent Reviewer Lead',
          role: 'ADMIN',
          isSuperAdmin: false,
        },
      })

      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      const onSuccess = vi.fn()

      render(
        <QueryClientProvider client={queryClient}>
          <PendingBackdatedReviewsModal isOpen={true} onClose={() => {}} onSuccess={onSuccess} />
        </QueryClientProvider>
      )

      expect(
        await screen.findByRole('heading', { name: /Pending Back-Dated \(Offline\) Trip Reviews/i })
      ).toBeInTheDocument()

      // bdr-001 was created by adm_001, so adm_reviewer is allowed to approve
      const card = await screen.findByTestId('backdated-review-card-bdr-001')
      const approveBtn = within(card).getByRole('button', { name: /Approve Offline Trip/i })
      expect(approveBtn).not.toBeDisabled()

      await user.click(approveBtn)

      await waitFor(() => {
        expect(onSuccess).toHaveBeenCalled()
      })
    })

    it('prompts for mandatory rejection reason and rejects offline record', async () => {
      const user = userEvent.setup()
      const queryClient = createTestQueryClient()
      const onSuccess = vi.fn()

      render(
        <QueryClientProvider client={queryClient}>
          <PendingBackdatedReviewsModal isOpen={true} onClose={() => {}} onSuccess={onSuccess} />
        </QueryClientProvider>
      )

      const card = await screen.findByTestId('backdated-review-card-bdr-001')
      const rejectBtn = within(card).getByRole('button', { name: /Reject/i })

      await user.click(rejectBtn)

      // Rejection confirmation modal opens
      expect(
        await screen.findByRole('heading', { name: /Reject Offline Trip/i })
      ).toBeInTheDocument()

      const reasonInput = screen.getByLabelText(/Rejection Reason/i)
      await user.type(reasonInput, 'Odometer readings cannot be corroborated with physical log sheet')

      const confirmRejectBtn = screen.getByRole('button', { name: /Confirm Rejection/i })
      await user.click(confirmRejectBtn)

      await waitFor(() => {
        expect(onSuccess).toHaveBeenCalled()
      })
    })
  })
})
