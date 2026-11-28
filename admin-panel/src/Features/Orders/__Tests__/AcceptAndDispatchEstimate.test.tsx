import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { AcceptOrderModal } from '@/Features/Orders/Components/AcceptOrderModal'
import { DispatchDriverModal } from '@/Features/Orders/Components/DispatchDriverModal'
import type { Order } from '@/Features/Orders/Types'

const baseOrder: Order = {
  id: 'ord-est-001',
  orderCode: 'ORD-EST-1001',
  companyId: 'cmp-google',
  companyName: 'Google India',
  status: 'RECEIVED',
  source: 'B2B_PORTAL',
  pickupAddress: 'Whitefield, Bengaluru',
  pickupLatitude: 12.97,
  pickupLongitude: 77.75,
  dropAddress: 'Electronic City, Bengaluru',
  dropLatitude: 12.84,
  dropLongitude: 77.66,
  vehicleNeeded: 'SEDAN',
  goodsType: 'FLEET',
  cargoWeightKg: 0,
  distanceKm: 12,
  etaMinutes: 35,
  scheduledDate: '2026-11-27',
  scheduledTime: '20:05',
  scheduledAt: '2026-11-27T14:35:00.000Z',
  fare: null,
  amount: null,
  createdAt: '2026-11-27T10:00:00.000Z',
  updatedAt: '2026-11-27T10:00:00.000Z',
}

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

describe('AcceptOrderModal & DispatchDriverModal Fare Estimation & Payout Preview', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
    useAuthStore.getState().setSession({
      accessToken: 'admin-token',
      expiresIn: 900,
      admin: {
        id: 'adm-001',
        email: 'admin@hired.com',
        name: 'Regional Admin',
        role: 'ADMIN',
        isSuperAdmin: false,
        canViewPrices: true,
      },
    })
  })

  it('auto-fills client estimate and accepts without override reason when unchanged', async () => {
    const user = userEvent.setup()
    let capturedAcceptPayload: Record<string, unknown> | null = null

    server.use(
      http.get('/api/v1/staff/orders/:id/estimate', () =>
        HttpResponse.json({
          status: 'success',
          data: {
            orderId: baseOrder.id,
            hasEstimate: true,
            priceMasked: false,
            clientEstimate: {
              chartId: 'chart-google',
              chartName: 'Google Rate Card',
              source: 'COMPANY_CUSTOM',
              pricingMode: 'EXCESS_KM',
              distanceKm: 12,
              baseFare: 250,
              ratePerKm: 20,
              billableKm: 2,
              distanceFare: 40,
              estimatedFare: 290,
            },
            driverPayoutEstimate: null,
          },
        }),
      ),
      http.post('/api/v1/staff/orders/:id/accept', async ({ request }) => {
        capturedAcceptPayload = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          status: 'success',
          data: {
            id: baseOrder.id,
            code: baseOrder.orderCode,
            status: 'ACCEPTED',
            amount: 290,
            deliveryOtp: '4821',
            fareConfirmedAt: new Date().toISOString(),
            fareAdjustmentNote: null,
          },
        })
      }),
    )

    renderWithQuery(<AcceptOrderModal order={baseOrder} isOpen={true} onClose={() => {}} />)

    const amountInput = await screen.findByLabelText(/Approved Fare Amount/i)
    await waitFor(() => {
      expect(amountInput).toHaveValue(290)
    })
    expect(screen.queryByLabelText(/Fare Override Reason/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Approve Request/i }))

    await waitFor(() => {
      expect(capturedAcceptPayload).toEqual({ amount: 290 })
    })
  })

  it('requires override reason when edited away from chart estimate and previews driver payout', async () => {
    const user = userEvent.setup()
    let capturedAcceptPayload: Record<string, unknown> | null = null

    server.use(
      http.get('/api/v1/staff/orders/:id/estimate', ({ request }) => {
        const url = new URL(request.url)
        const driverId = url.searchParams.get('driverId')
        return HttpResponse.json({
          status: 'success',
          data: {
            orderId: baseOrder.id,
            hasEstimate: true,
            priceMasked: false,
            clientEstimate: {
              chartId: 'chart-google',
              chartName: 'Google Rate Card',
              source: 'COMPANY_CUSTOM',
              pricingMode: 'EXCESS_KM',
              distanceKm: 12,
              baseFare: 250,
              ratePerKm: 20,
              billableKm: 2,
              distanceFare: 40,
              estimatedFare: 290,
            },
            driverPayoutEstimate: driverId
              ? {
                  driverId,
                  driverName: 'Ramu',
                  driverType: 'COMMISSION',
                  chartId: 'd-chart',
                  chartName: 'Phase 2 Driver Chart',
                  distanceKm: 12,
                  scheduledAt: baseOrder.scheduledAt!,
                  isAfterEightPm: true,
                  timeBandLabel: 'AFTER_8_PM',
                  baseRate: 350,
                  applicablePercent: 100,
                  estimatedPayout: 350,
                  requiresManualShare: false,
                }
              : null,
          },
        })
      }),
      http.post('/api/v1/staff/orders/:id/accept', async ({ request }) => {
        capturedAcceptPayload = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          status: 'success',
          data: {
            id: baseOrder.id,
            code: baseOrder.orderCode,
            status: 'ASSIGNED',
            amount: 450,
            deliveryOtp: '123456',
            fareConfirmedAt: new Date().toISOString(),
            fareAdjustmentNote: 'Extra detention charge',
          },
        })
      }),
    )

    renderWithQuery(<AcceptOrderModal order={baseOrder} isOpen={true} onClose={() => {}} />)

    const amountInput = await screen.findByLabelText(/Approved Fare Amount/i)
    await waitFor(() => expect(amountInput).toHaveValue(290))

    // Select driver to see Driver Payout preview with After 8 PM IST badge
    const driverSelect = screen.getByLabelText(/Assign Driver \(Optional\)/i)
    await user.selectOptions(driverSelect, 'drv-101')

    const payoutCard = await screen.findByTestId('driver-payout-preview')
    expect(within(payoutCard).getByText(/After 8 PM/i)).toBeInTheDocument()
    expect(within(payoutCard).getByText(/₹350/)).toBeInTheDocument()

    // Edit amount away from chart estimate
    await user.clear(amountInput)
    await user.type(amountInput, '450')

    const overrideTextarea = await screen.findByLabelText(/Fare Override Reason/i)
    await user.click(screen.getByRole('button', { name: /Approve Request/i }))
    expect(
      await screen.findByText(/override reason of at least 5 characters/i),
    ).toBeInTheDocument()
    expect(capturedAcceptPayload).toBeNull()

    await user.type(overrideTextarea, 'Extra detention charge')
    await user.click(screen.getByRole('button', { name: /Approve Request/i }))

    await waitFor(() => {
      expect(capturedAcceptPayload).toEqual({
        amount: 450,
        note: 'Extra detention charge',
        driverId: 'drv-101',
      })
    })
  })

  it('masks fare for Ops Exec without price access and disables approve when no chart matches', async () => {
    const user = userEvent.setup()
    useAuthStore.getState().setSession({
      accessToken: 'ops-token',
      expiresIn: 900,
      admin: {
        id: 'ops-001',
        email: 'ops@hired.com',
        name: 'Ops Exec',
        role: 'OPERATIONS_EXECUTIVE',
        isSuperAdmin: false,
        canViewPrices: false,
      },
    })

    let capturedAcceptPayload: Record<string, unknown> | null = null
    server.use(
      http.get('/api/v1/staff/orders/:id/estimate', () =>
        HttpResponse.json({
          status: 'success',
          data: {
            orderId: baseOrder.id,
            hasEstimate: true,
            priceMasked: true,
            clientEstimate: null,
            driverPayoutEstimate: null,
          },
        }),
      ),
      http.post('/api/v1/staff/orders/:id/accept', async ({ request }) => {
        capturedAcceptPayload = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          status: 'success',
          data: {
            id: baseOrder.id,
            code: baseOrder.orderCode,
            status: 'ACCEPTED',
            amount: 290,
            deliveryOtp: '4821',
            fareConfirmedAt: new Date().toISOString(),
            fareAdjustmentNote: null,
          },
        })
      }),
    )

    const { unmount } = renderWithQuery(
      <AcceptOrderModal order={baseOrder} isOpen={true} onClose={() => {}} />,
    )

    expect(await screen.findByText(/Auto-calculated from Client Price Chart/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/Approved Fare Amount/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Approve Request/i }))
    await waitFor(() => {
      expect(capturedAcceptPayload).toEqual({})
    })
    unmount()

    // When no chart matches for Ops Exec without price access, block with escalation alert
    server.use(
      http.get('/api/v1/staff/orders/:id/estimate', () =>
        HttpResponse.json({
          status: 'success',
          data: {
            orderId: baseOrder.id,
            hasEstimate: false,
            priceMasked: true,
            clientEstimate: null,
            driverPayoutEstimate: null,
          },
        }),
      ),
    )

    renderWithQuery(<AcceptOrderModal order={baseOrder} isOpen={true} onClose={() => {}} />)
    expect(
      await screen.findByText(/Escalate to Admin or Accounts to approve with a manual fare/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Approve Request/i })).toBeDisabled()
  })

  it('supports pre-start fare edit with override reason and driver payout preview in DispatchDriverModal', async () => {
    const user = userEvent.setup()
    let capturedDispatchPayload: Record<string, unknown> | null = null

    const acceptedOrder: Order = {
      ...baseOrder,
      status: 'ACCEPTED',
      amount: 290,
      fare: 290,
    }

    server.use(
      http.get('/api/v1/staff/orders/:id/estimate', ({ request }) => {
        const url = new URL(request.url)
        const driverId = url.searchParams.get('driverId')
        return HttpResponse.json({
          status: 'success',
          data: {
            orderId: acceptedOrder.id,
            hasEstimate: true,
            priceMasked: false,
            clientEstimate: {
              chartId: 'chart-google',
              chartName: 'Google Rate Card',
              source: 'COMPANY_CUSTOM',
              pricingMode: 'EXCESS_KM',
              distanceKm: 12,
              baseFare: 250,
              ratePerKm: 20,
              billableKm: 2,
              distanceFare: 40,
              estimatedFare: 290,
            },
            driverPayoutEstimate: driverId
              ? {
                  driverId,
                  driverName: 'Sunil Kulkarni',
                  driverType: 'COMMISSION',
                  chartId: 'd-chart',
                  chartName: 'Phase 2 Driver Chart',
                  distanceKm: 12,
                  scheduledAt: acceptedOrder.scheduledAt!,
                  isAfterEightPm: true,
                  timeBandLabel: 'AFTER_8_PM',
                  baseRate: 350,
                  applicablePercent: 100,
                  estimatedPayout: 350,
                  requiresManualShare: false,
                }
              : null,
          },
        })
      }),
      http.post('/api/v1/staff/orders/:id/dispatch', async ({ request }) => {
        capturedDispatchPayload = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          status: 'success',
          data: {
            orderId: acceptedOrder.id,
            orderCode: acceptedOrder.orderCode,
            orderStatus: 'ASSIGNED',
            trip: {
              id: 'trp-1',
              code: 'TRP-1',
              status: 'ASSIGNED',
              driverId: 'drv-101',
              driverName: 'Sunil Kulkarni',
              driverPhone: '9842308819',
              vehicleNumber: 'KL-07-CC-8821',
              scheduledAt: acceptedOrder.scheduledAt!,
              dropOtp: '123456',
            },
          },
        })
      }),
    )

    renderWithQuery(
      <DispatchDriverModal order={acceptedOrder} isOpen={true} onClose={() => {}} />,
    )

    await user.click(await screen.findByText('Sunil Kulkarni'))
    expect(await screen.findByTestId('driver-payout-preview')).toBeInTheDocument()

    const fareInput = screen.getByLabelText(/Client Fare Amount/i)
    expect(fareInput).toHaveValue(290)
    await user.clear(fareInput)
    await user.type(fareInput, '360')

    const reasonInput = await screen.findByLabelText(/Fare Override Reason/i)
    await user.type(reasonInput, 'Toll bridge detour confirmed')
    await user.click(screen.getByRole('button', { name: /Assign Driver/i }))

    await waitFor(() => {
      expect(capturedDispatchPayload).toEqual({
        driverId: 'drv-101',
        scheduledAt: acceptedOrder.scheduledAt,
        amount: 360,
        note: 'Toll bridge detour confirmed',
      })
    })
  })

  it('shows Available, Unmarked, and disabled Busy drivers with badges and requires override confirmation for Unmarked drivers', async () => {
    const user = userEvent.setup()
    let capturedDispatchPayload: Record<string, unknown> | null = null
    const acceptedOrder: Order = { ...baseOrder, status: 'ACCEPTED', amount: 290 }

    server.use(
      http.get('/api/v1/staff/orders/candidate-drivers', () =>
        HttpResponse.json({
          status: 'success',
          data: {
            drivers: [
              {
                id: 'drv-avail',
                driverCode: 'DRV-001',
                fullName: 'Arjun Available',
                phone: '+919900110001',
                vehicleNumber: 'KL-07-AA-1001',
                availabilityStatus: 'AVAILABLE',
                availabilityLabel: 'Available',
                isSelectable: true,
                requiresOverride: false,
                conflictTrip: null,
              },
              {
                id: 'drv-unmarked',
                driverCode: 'DRV-002',
                fullName: 'Babu Unmarked',
                phone: '+919900110002',
                vehicleNumber: 'KL-07-AA-1002',
                availabilityStatus: 'UNMARKED',
                availabilityLabel: 'Unmarked',
                isSelectable: true,
                requiresOverride: true,
                conflictTrip: null,
              },
              {
                id: 'drv-busy',
                driverCode: 'DRV-003',
                fullName: 'Chetan Busy',
                phone: '+919900110003',
                vehicleNumber: 'KL-07-AA-1003',
                availabilityStatus: 'BUSY',
                availabilityLabel: 'Busy',
                isSelectable: false,
                requiresOverride: false,
                conflictTrip: {
                  id: 'trp-99',
                  code: 'TRP-20261127-9999',
                  scheduledAt: '2026-11-27T14:35:00.000Z',
                },
              },
            ],
          },
        }),
      ),
      http.post('/api/v1/staff/orders/:id/dispatch', async ({ request }) => {
        capturedDispatchPayload = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          status: 'success',
          data: {
            orderId: acceptedOrder.id,
            orderCode: acceptedOrder.orderCode,
            orderStatus: 'ASSIGNED',
            trip: {
              id: 'trp-new',
              code: 'TRP-NEW-1',
              status: 'ASSIGNED',
              driverId: 'drv-unmarked',
              driverName: 'Babu Unmarked',
              driverPhone: '+919900110002',
              vehicleNumber: 'KL-07-AA-1002',
              scheduledAt: acceptedOrder.scheduledAt,
              dropOtp: '123456',
            },
          },
        })
      }),
    )

    renderWithQuery(
      <DispatchDriverModal order={acceptedOrder} isOpen={true} onClose={() => {}} />,
    )

    expect(await screen.findByText('Arjun Available')).toBeInTheDocument()
    expect(screen.getByText('Available')).toBeInTheDocument()
    expect(screen.getByText('Unmarked')).toBeInTheDocument()
    expect(screen.getByText('Busy')).toBeInTheDocument()
    expect(screen.getByText(/Conflict: TRP-20261127-9999/i)).toBeInTheDocument()

    // Clicking disabled Busy driver must not select it
    await user.click(screen.getByText('Chetan Busy'))
    expect(
      screen.queryByText(/Confirm override for driver with unmarked availability/i),
    ).not.toBeInTheDocument()

    // Selecting Unmarked driver shows override checkbox and requires checking before submit
    await user.click(screen.getByText('Babu Unmarked'))
    const overrideCheckbox = await screen.findByRole('checkbox', {
      name: /Confirm override for driver with unmarked availability/i,
    })
    await user.click(screen.getByRole('button', { name: /Assign Driver/i }))
    expect(capturedDispatchPayload).toBeNull()

    await user.click(overrideCheckbox)
    await user.click(screen.getByRole('button', { name: /Assign Driver/i }))

    await waitFor(() => {
      expect(capturedDispatchPayload).toEqual({
        driverId: 'drv-unmarked',
        scheduledAt: acceptedOrder.scheduledAt,
        opsOverrideConfirm: true,
      })
    })
  })
})
