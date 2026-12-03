import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { OrdersPage } from '@/Features/Orders/Pages/OrdersPage'
import { TripDetailPage } from '../Pages/TripDetailPage'
import { TRIP_ENDPOINTS, ODOMETER_ENDPOINTS } from '../Api/Endpoints'

const linkedOrderId = 'bc689706-498e-493a-9d14-218f0f950c6d'

function renderTripDetail(tripId = 'trip-proof-101') {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  })
  return render(
    <MemoryRouter initialEntries={[`/trips/${tripId}`]}>
      <QueryClientProvider client={queryClient}>
        <Routes>
          <Route path="/trips/:id" element={<TripDetailPage />} />
          <Route path="/drivers/drv-1" element={<h1>Driver Profile</h1>} />
          <Route path="/orders" element={<OrdersPage />} />
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('TripDetailPage — Full Proofs, Selfies, Odometer, Expenses & Phase 2 Payout', () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: 'admin-token',
      status: 'authenticated',
      admin: {
        id: 'adm-1',
        email: 'admin@hired.com',
        name: 'Fleet Admin',
        role: 'ADMIN',
        isSuperAdmin: false,
        canViewPrices: true,
      },
    })

    server.use(
      http.get(TRIP_ENDPOINTS.TRIP('trip-proof-101'), () =>
        HttpResponse.json({
          status: 'success',
          data: {
            id: 'trip-proof-101',
            code: 'TRP-PROOF-101',
            orderId: linkedOrderId,
            orderCode: 'ORD-9001',
            status: 'CLOSED',
            entityType: 'B2B',
            category: 'VEHICLE_CHANGE',
            notes: [
              'Luggage Assistance Needed',
              'Use the side entrance.',
              '[2026-11-28T21:58:53.491Z] Reassigned from driver drv-2 to drv-3. Reason: Driver unavailable',
              'Confirmed with dispatch',
              '[2026-11-29T21:59:00.021Z] Reassigned from driver drv-3 to drv-1. Reason: Schedule change',
            ].join('\n'),
            company: {
              id: 'comp-1',
              name: 'Cochin Fleet Co',
              contactPerson: 'Arjun Menon',
              contactPhone: '9847001122',
            },
            driver: {
              id: 'drv-1',
              driverCode: 'DRV-007',
              fullName: 'Vikram Nair',
              phone: '9847002233',
              driverType: 'SALARIED',
            },
            vehicle: {
              registrationNumber: 'KL-07-XY-1234',
              model: 'Innova Hycross',
              vehicleNeeded: 'SUV/MUV',
              transmission: 'AUTOMATIC',
            },
            route: {
              pickupAddress: 'Edappally Yard, Kochi',
              dropAddress: 'Kakkanad Infopark, Kochi',
              pickupCoordinates: { latitude: 10.0261, longitude: 76.3125 },
              destinationCoordinates: { latitude: 10.0102, longitude: 76.3639 },
              distanceKm: 24,
            },
            timing: {
              scheduledAt: '2026-11-28T04:30:00.000Z',
              startedAt: '2026-11-28T04:35:00.000Z',
              completedAt: '2026-11-28T05:35:00.000Z',
            },
            commercial: {
              tripAmount: 2200,
              driverSplitPercent: 70,
              companySplitPercent: 30,
              walletCreditAmount: 137.5,
              payoutStatus: 'CREDITED',
              payoutHoldStatus: 'NONE',
              appliedDriverType: 'SALARIED',
            },
            payoutSnapshot: {
              driverType: 'SALARIED',
              distanceKm: 24,
              baseRate: 550,
              applicablePercent: 25,
              isAfterEightPm: false,
              calculatedAmount: 137.5,
              outsourcedAmount: null,
              isHeldForReview: false,
              holdReason: null,
              releasedAt: null,
            },
            evidence: {
              startSelfie: {
                key: 'trip-start-selfies/drv-1/trip-proof-101/start.jpg',
                viewUrl: 'https://cdn.example.com/start-selfie.jpg',
              },
              closeSelfie: {
                key: 'trip-end-selfies/drv-1/trip-proof-101/close.jpg',
                viewUrl: 'https://cdn.example.com/close-selfie.jpg',
              },
              startOdometerReading: 10200,
              startOdometerPhoto: {
                key: 'trip-evidence/drv-1/trip-proof-101/odo-start.jpg',
                viewUrl: 'https://cdn.example.com/odo-start.jpg',
              },
              endOdometerReading: 10224,
              endOdometerPhoto: {
                key: 'trip-evidence/drv-1/trip-proof-101/odo-end.jpg',
                viewUrl: 'https://cdn.example.com/odo-end.jpg',
              },
              odometerDistanceKm: 24,
              gpsDistanceKm: 23.4,
              discrepancyPercent: 2.5,
              gpsSignalPoor: false,
              driverExplanation: null,
              startVehiclePhotos: {
                front: { key: 'sf', viewUrl: 'https://cdn.example.com/start-front.jpg' },
                back: { key: 'sb', viewUrl: 'https://cdn.example.com/start-back.jpg' },
                left: { key: 'sl', viewUrl: 'https://cdn.example.com/start-left.jpg' },
                right: { key: 'sr', viewUrl: 'https://cdn.example.com/start-right.jpg' },
              },
              closeVehiclePhotos: {
                front: { key: 'cf', viewUrl: 'https://cdn.example.com/close-front.jpg' },
                back: { key: 'cb', viewUrl: 'https://cdn.example.com/close-back.jpg' },
                left: { key: 'cl', viewUrl: 'https://cdn.example.com/close-left.jpg' },
                right: { key: 'cr', viewUrl: 'https://cdn.example.com/close-right.jpg' },
              },
              secondaryVehiclePhotos: {
                front: { key: 'secf', viewUrl: 'https://cdn.example.com/sec-front.jpg' },
                back: { key: 'secb', viewUrl: 'https://cdn.example.com/sec-back.jpg' },
                left: { key: 'secl', viewUrl: 'https://cdn.example.com/sec-left.jpg' },
                right: { key: 'secr', viewUrl: 'https://cdn.example.com/sec-right.jpg' },
              },
              backdatedEvidencePhotos: [],
              handoverChecklist: {
                keyHandoverConfirmed: true,
                notes: 'Handed spare key to yard supervisor',
              },
              customChecklistItems: [
                { id: 'chk-1', label: 'Fuel level verified', completed: true },
                {
                  id: 'chk-2',
                  label: 'Job card',
                  completed: true,
                  photo: { key: 'job-card', viewUrl: 'https://cdn.example.com/job-card.jpg' },
                },
                { id: 'chk-3', label: 'Workshop notes', completed: true, value: 'Front left tyre replaced.' },
                { id: 'chk-4', label: 'Missing tools', completed: true, value: 0 },
              ],
              startCoordinates: { latitude: 10.0261, longitude: 76.3125 },
              endCoordinates: { latitude: 10.0102, longitude: 76.3639 },
              startedAt: '2026-11-28T04:35:00.000Z',
              completedAt: '2026-11-28T05:35:00.000Z',
              endedAt: '2026-11-28T05:35:00.000Z',
            },
            expenses: [
              {
                id: 'exp-1',
                type: 'TOLL',
                amount: 140,
                description: 'NH-66 Toll Plaza',
                status: 'APPROVED',
                approvedAmount: 140,
                rejectionReason: null,
                receiptPath: 'trip-expenses/exp-1.jpg',
                receiptViewUrl: 'https://cdn.example.com/toll-receipt.jpg',
                createdAt: '2026-11-28T05:00:00.000Z',
                reviewedAt: '2026-11-28T06:00:00.000Z',
              },
            ],
            closure: {
              outcome: 'COMPLETED',
              closedBy: 'DRIVER',
              closureNote: 'Vehicle handed over cleanly at Infopark bay',
              closureNotedAt: '2026-11-28T05:35:00.000Z',
            },
            review: {
              rating: 5,
              comment: 'Prompt and courteous handover',
              createdAt: '2026-11-28T05:45:00.000Z',
            },
          },
        }),
      ),
      http.get(ODOMETER_ENDPOINTS.VERIFICATION('trip-proof-101'), () =>
        HttpResponse.json({
          status: 'success',
          data: {
            id: 'odo-proof-1',
            tripId: 'trip-proof-101',
            startOdometerReading: 10200,
            startOdometerPhotoKey: 'trip-evidence/drv-1/trip-proof-101/odo-start.jpg',
            startOdometerPhotoUrl: 'https://cdn.example.com/odo-start.jpg',
            endOdometerReading: 10224,
            endOdometerPhotoKey: 'trip-evidence/drv-1/trip-proof-101/odo-end.jpg',
            endOdometerPhotoUrl: 'https://cdn.example.com/odo-end.jpg',
            odometerDistanceKm: 24,
            gpsDistanceKm: 23.4,
            discrepancyPercent: 2.5,
            isDiscrepancyHeld: false,
            driverExplanation: null,
            resolvedById: null,
            resolutionNote: null,
            resolvedAt: null,
            createdAt: '2026-11-28T04:35:00.000Z',
            updatedAt: '2026-11-28T05:35:00.000Z',
          },
        }),
      ),
    )
  })

  it('shows the assigned driver name and opens that driver’s profile', async () => {
    const user = userEvent.setup()
    renderTripDetail()

    expect(await screen.findByText('Vikram Nair')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'View Driver Details' }))
    expect(await screen.findByRole('heading', { name: 'Driver Profile' })).toBeInTheDocument()
  })

  it('opens the linked order even when it is absent from the orders list', async () => {
    server.use(
      http.get(`/api/v1/staff/orders/${linkedOrderId}`, () =>
        HttpResponse.json({
          status: 'success',
          data: { order: { id: linkedOrderId, code: 'ORD-9001', status: 'ASSIGNED' } },
        }),
      ),
    )
    const user = userEvent.setup()
    renderTripDetail()

    await user.click(await screen.findByRole('link', { name: 'Order ORD-9001' }))

    expect(await screen.findByText('ORD-9001')).toBeInTheDocument()
    await user.click(screen.getByTitle('Close'))
    expect(screen.queryByText('ORD-9001')).not.toBeInTheDocument()
  })

  it('omits the order link for a standalone trip', async () => {
    server.use(
      http.get(TRIP_ENDPOINTS.TRIP('trip-proof-101'), () =>
        HttpResponse.json({
          status: 'success',
          data: { id: 'trip-proof-101', code: 'TRP-PROOF-101', route: {}, orderId: null },
        }),
      ),
    )
    renderTripDetail()

    expect(await screen.findByText('TRP-PROOF-101')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /order/i })).not.toBeInTheDocument()
  })

  it('shows the trip instructions without appended reassignment history', async () => {
    renderTripDetail()

    const notes = await screen.findByText('Luggage Assistance Needed Use the side entrance.')
    expect(notes.textContent).toBe('Luggage Assistance Needed\nUse the side entrance.')
    expect(screen.queryByText(/Reassigned from driver|Confirmed with dispatch/)).not.toBeInTheDocument()
  })

  it('renders selfies, 4-angle vehicle photos, checklists, odometer thumbnails, expenses, closure, rating, and Phase 2 payout without legacy split', async () => {
    const user = userEvent.setup()
    renderTripDetail('trip-proof-101')

    expect(await screen.findByText('TRP-PROOF-101')).toBeInTheDocument()

    // Legacy driver/platform split must NOT appear
    expect(screen.queryByText(/Platform Share/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Driver Share \(70%\)/i)).not.toBeInTheDocument()

    // Phase 2 Fare & Driver Payout card
    expect(screen.getByText(/Fare & Driver Payout/i)).toBeInTheDocument()
    expect(screen.getByText(/Salaried Share %/i)).toBeInTheDocument()
    expect(screen.getByText('25%')).toBeInTheDocument()

    // Driver Selfies & Vehicle 4-angle photos
    expect(screen.getAllByText('Start Trip Selfie')[0]).toBeInTheDocument()
    expect(screen.getAllByText('End / Close Selfie')[0]).toBeInTheDocument()
    expect(screen.getByAltText('Start Trip Selfie')).toHaveAttribute(
      'src',
      'https://cdn.example.com/start-selfie.jpg',
    )
    expect(screen.getByAltText('Start • Front')).toHaveAttribute(
      'src',
      'https://cdn.example.com/start-front.jpg',
    )
    expect(screen.getByAltText('Close • Back')).toHaveAttribute(
      'src',
      'https://cdn.example.com/close-back.jpg',
    )
    expect(screen.getByAltText('Secondary • Left')).toHaveAttribute(
      'src',
      'https://cdn.example.com/sec-left.jpg',
    )

    // Handover & Custom checklist
    expect(screen.getByText(/Handed spare key to yard supervisor/i)).toBeInTheDocument()
    const checklist = within(screen.getByRole('list', { name: 'Work Type Checklist' }))
    expect(checklist.getByText('Fuel level verified')).toBeInTheDocument()
    expect(checklist.getAllByText('Driver response', { selector: 'dt' })).toHaveLength(2)
    expect(checklist.getByText('Front left tyre replaced.', { selector: 'dd' })).toBeInTheDocument()
    expect(checklist.getByText('0', { selector: 'dd' })).toBeInTheDocument()
    expect(checklist.queryByRole('img', { name: 'Fuel level verified' })).not.toBeInTheDocument()
    expect(checklist.getByRole('img', { name: 'Job card' })).toHaveAttribute('src', 'https://cdn.example.com/job-card.jpg')
    await user.click(checklist.getByRole('button', { name: /Job card/ }))
    const photoDialog = await screen.findByRole('dialog')
    expect(within(photoDialog).getByAltText('Job card')).toHaveAttribute('src', 'https://cdn.example.com/job-card.jpg')
    await user.click(within(photoDialog).getByRole('button', { name: /^Close$/i }))

    // Odometer inline photos & readings
    expect(await screen.findByText('10,200 km')).toBeInTheDocument()
    expect(screen.getByText('10,224 km')).toBeInTheDocument()
    expect(screen.getByAltText('Start Odometer')).toHaveAttribute(
      'src',
      'https://cdn.example.com/odo-start.jpg',
    )

    // Expenses & Receipt preview
    expect(screen.getByText('NH-66 Toll Plaza')).toBeInTheDocument()
    const viewReceiptBtn = screen.getByRole('button', { name: /View Receipt/i })
    await user.click(viewReceiptBtn)
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByAltText('TOLL Expense Receipt')).toHaveAttribute(
      'src',
      'https://cdn.example.com/toll-receipt.jpg',
    )
    await user.click(within(dialog).getByRole('button', { name: /^Close$/i }))

    // Closure & Customer Rating
    expect(screen.getByText(/Vehicle handed over cleanly at Infopark bay/i)).toBeInTheDocument()
    expect(screen.getByText(/5\.0 \/ 5\.0 Customer Rating/i)).toBeInTheDocument()
    expect(screen.getByText(/Prompt and courteous handover/i)).toBeInTheDocument()
  })

  it('shows odometer readings, photos, and trip evidence to ACCOUNTS using trip fallback when odometer endpoint errors, without resolve button', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'valid_accounts_token',
      expiresIn: 900,
      admin: {
        id: 'adm-accounts-1',
        email: 'ramu@hired.com',
        name: 'Ramu',
        isSuperAdmin: false,
        role: 'ACCOUNTS',
      },
    })

    server.use(
      http.get(ODOMETER_ENDPOINTS.VERIFICATION('trip-proof-101'), () =>
        HttpResponse.json({ message: 'Forbidden' }, { status: 403 }),
      ),
    )

    renderTripDetail('trip-proof-101')

    expect(await screen.findByText('TRP-PROOF-101')).toBeInTheDocument()
    expect(await screen.findByText('10,200 km')).toBeInTheDocument()
    expect(screen.getByText('10,224 km')).toBeInTheDocument()
    expect(screen.getByAltText('Start Odometer')).toHaveAttribute(
      'src',
      'https://cdn.example.com/odo-start.jpg',
    )
    expect(screen.getByAltText('Start Trip Selfie')).toHaveAttribute(
      'src',
      'https://cdn.example.com/start-selfie.jpg',
    )
    expect(screen.getByRole('img', { name: 'Job card' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Resolve Variance/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'View Driver Details' })).not.toBeInTheDocument()
    expect(screen.getByText('Order ORD-9001')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Order ORD-9001' })).not.toBeInTheDocument()
  })
})
