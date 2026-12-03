import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { TripDetailPage } from '../Pages/TripDetailPage'
import { TRIP_ENDPOINTS } from '../Api/Endpoints'

function renderTripDetail(tripId: string) {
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
        </Routes>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

function makeLiveTripPayload(overrides: Record<string, unknown> = {}) {
  return {
    id: 'trip-otp-1',
    code: 'TRP-OTP-001',
    status: 'ONGOING',
    orderId: 'ord-1',
    orderCode: 'ORD-001',
    company: {
      id: 'cmp-1',
      name: 'Acme Fleet',
      contactPerson: 'Jane Doe',
      contactPhone: '+919847000111',
    },
    driver: {
      id: 'drv-1',
      driverCode: 'DRV-101',
      fullName: 'Raju K',
      phone: '+919800000101',
    },
    vehicle: {
      vehicleNeeded: 'SEDAN',
      registrationNumber: 'KL-07-AA-1001',
      model: 'Honda City',
      transmission: 'MANUAL',
    },
    route: {
      pickupAddress: 'Edappally',
      dropAddress: 'Vyttila',
      distanceKm: 10,
    },
    timing: {
      scheduledAt: '2026-12-02T09:00:00.000Z',
    },
    dropOtp: '492817',
    commercial: { tripAmount: 1200, walletCreditAmount: 960 },
    createdAt: '2026-12-02T04:00:00.000Z',
    updatedAt: '2026-12-02T04:00:00.000Z',
    ...overrides,
  }
}

describe('TripDetailPage Closure OTP & B2C CategoryView Visibility', () => {
  beforeEach(() => {
    useAuthStore.setState({
      accessToken: 'token',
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
  })

  it('renders TripB2CDetailsCard and Customer Link OTP when backend sends categoryView-only B2C DTO', async () => {
    server.use(
      http.get(TRIP_ENDPOINTS.TRIP('trip-b2c-cv'), () =>
        HttpResponse.json({
          status: 'success',
          data: makeLiveTripPayload({
            id: 'trip-b2c-cv',
            code: 'TRP-B2C-099',
            dropOtp: '774411',
            company: { name: 'Retail Trip', contactPerson: null, contactPhone: null },
            categoryView: {
              category: 'DELIVERY',
              entityType: 'B2C',
              b2cType: 'ROUND_TRIP',
              otpRequired: true,
              b2cDetails: {
                b2cType: 'ROUND_TRIP',
                customerName: 'Anjali Menon',
                customerPhone: '+919847123456',
                customerEmail: 'anjali@example.com',
                extraContactPhone: '+919847123999',
                trackingToken: 'tok-live-b2c',
                b2cLinkOtp: '774411',
              },
            },
          }),
        }),
      ),
    )

    renderTripDetail('trip-b2c-cv')

    expect(await screen.findByText('B2C Retail Trip')).toBeInTheDocument()
    expect(screen.getByText('Customer Link OTP')).toBeInTheDocument()
    expect(screen.getByText('774411')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Customer OTP & Tracking/i })).toBeInTheDocument()
  })

  it('shows Yard Receiver OTP for RETURN and OTP Not Required for OTHER_WORKS when otpRequired=false', async () => {
    server.use(
      http.get(TRIP_ENDPOINTS.TRIP('trip-ret-1'), () =>
        HttpResponse.json({
          status: 'success',
          data: makeLiveTripPayload({
            id: 'trip-ret-1',
            dropOtp: '111111',
            contact: {
              name: 'Yard Receiver Name',
              phone: '+919847000777',
              email: 'receiver@partner.in',
              additionalPhones: ['+919847000778'],
            },
            categoryView: {
              category: 'RETURN',
              entityType: 'B2B',
              otpRequired: true,
              returnDetails: {
                yardReceiverOtp: '889900',
              },
            },
          }),
        }),
      ),
      http.get(TRIP_ENDPOINTS.TRIP('trip-ow-no-otp'), () =>
        HttpResponse.json({
          status: 'success',
          data: makeLiveTripPayload({
            id: 'trip-ow-no-otp',
            dropOtp: null,
            category: 'OTHER_WORKS',
            otpRequired: false,
          }),
        }),
      ),
    )

    renderTripDetail('trip-ret-1')
    expect(await screen.findByText('Yard Receiver OTP')).toBeInTheDocument()
    expect(screen.getByText('889900')).toBeInTheDocument()
    expect(screen.getByText('Yard Receiver Contact')).toBeInTheDocument()
    expect(screen.getByText('Yard Receiver Name')).toBeInTheDocument()
    expect(screen.getByText('receiver@partner.in')).toBeInTheDocument()
    expect(screen.getByText(/\+91\s*98470\s*00778/)).toBeInTheDocument()

    renderTripDetail('trip-ow-no-otp')
    expect(
      await screen.findByText(/OTP closure is not required for this Other Works trip/i),
    ).toBeInTheDocument()
  })

  it('allows OPERATIONS_EXECUTIVE to see closure OTP and hides it from ACCOUNTS', async () => {
    server.use(
      http.get(TRIP_ENDPOINTS.TRIP('trip-rbac-1'), () =>
        HttpResponse.json({
          status: 'success',
          data: makeLiveTripPayload({
            id: 'trip-rbac-1',
            category: 'VEHICLE_CHANGE',
            dropOtp: '554433',
          }),
        }),
      ),
    )

    useAuthStore.setState({
      admin: {
        id: 'ops-1',
        email: 'ops@hired.com',
        name: 'Ops Exec',
        role: 'OPERATIONS_EXECUTIVE',
        isSuperAdmin: false,
        canViewPrices: false,
      },
    })

    const { unmount } = renderTripDetail('trip-rbac-1')
    expect(await screen.findByText('Receiver Handover OTP')).toBeInTheDocument()
    expect(screen.getByText('554433')).toBeInTheDocument()
    unmount()

    useAuthStore.setState({
      admin: {
        id: 'acc-1',
        email: 'acc@hired.com',
        name: 'Accounts User',
        role: 'ACCOUNTS',
        isSuperAdmin: false,
        canViewPrices: true,
      },
    })

    renderTripDetail('trip-rbac-1')
    expect(await screen.findByText('Route & Schedule')).toBeInTheDocument()
    expect(screen.queryByText('Receiver Handover OTP')).not.toBeInTheDocument()
    expect(screen.queryByText('554433')).not.toBeInTheDocument()
  })
})
