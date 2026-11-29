import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase } from '@/Test/Handlers'
import type { AuthAdmin } from '@/Features/Auth/Types'

function renderDashboard(admin: AuthAdmin) {
  useAuthStore.getState().setSession({
    accessToken: 'valid_staff_token',
    expiresIn: 900,
    admin,
  })

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  const router = createMemoryRouter(routes, { initialEntries: ['/dashboard'] })

  return {
    ...render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    ),
    router,
  }
}

describe('Phase 2 Role-Based Operations Dashboard', () => {
  beforeEach(() => {
    resetTestDatabase()
    useAuthStore.getState().clearSession()
  })

  it('renders Super Admin command center with KPIs, alerts, Today Trips (completed hidden by default), and driver availability', async () => {
    const user = userEvent.setup()
    renderDashboard({
      id: 'sa-1',
      email: 'superadmin@hired.com',
      name: 'Super Admin',
      isSuperAdmin: true,
      role: 'SUPER_ADMIN',
    })

    expect(await screen.findByText('Operations Command Center')).toBeInTheDocument()
    expect(screen.getByLabelText('Select region')).toBeInTheDocument()

    // Core KPI cards with real backend values
    expect(await screen.findByTestId('kpi-card-todays-orders')).toHaveTextContent('14')
    expect(screen.getByTestId('kpi-card-active-trips')).toHaveTextContent('6')
    expect(screen.getByTestId('kpi-card-delayed-trips')).toHaveTextContent('2')
    expect(screen.getByTestId('kpi-card-available-drivers')).toHaveTextContent('18')

    // Attention Required alerts
    expect(await screen.findByTestId('alert-item-delayed-trips')).toHaveTextContent('Delayed Trips')
    expect(screen.getByTestId('alert-item-odometer-discrepancies')).toHaveTextContent('3')

    // Today's Trips: completed trip hidden by default, delayed & discrepancy highlighted
    expect(await screen.findByTestId('trip-row-TRP-2026-101')).toBeInTheDocument()
    expect(screen.queryByTestId('trip-row-TRP-2026-102')).not.toBeInTheDocument()
    expect(within(screen.getByTestId('trip-row-TRP-2026-101')).getByText('Delayed')).toBeInTheDocument()
    expect(within(screen.getByTestId('trip-row-TRP-2026-101')).getByText(/Discrepancy/)).toBeInTheDocument()
    expect(within(screen.getByTestId('trip-row-TRP-2026-101')).getByText('₹2,450')).toBeInTheDocument()
    const tripLink = within(screen.getByTestId('trip-row-TRP-2026-101')).getByRole('link', {
      name: 'TRP-2026-101',
    })
    expect(tripLink).toHaveAttribute('href', '/trips/trip-active-1')

    // Toggle "Include completed" to show closed trip
    await user.click(screen.getByLabelText(/Include completed/i))
    expect(await screen.findByTestId('trip-row-TRP-2026-102')).toBeInTheDocument()

    // Driver Availability Overview
    expect(await screen.findByTestId('avail-count-available')).toHaveTextContent('18')
    expect(screen.getByTestId('avail-count-unavailable')).toHaveTextContent('4')
    expect(screen.getByTestId('avail-count-not-marked')).toHaveTextContent('8')
    expect(screen.getByTestId('avail-count-pending-leave')).toHaveTextContent('3')
  })

  it('opens Trips Management filtered to delayed trips from the dashboard card', async () => {
    const requestedFilters: Array<string | null> = []
    server.use(
      http.get('*/api/v1/staff/trips', ({ request }) => {
        const delayed = new URL(request.url).searchParams.get('delayed')
        requestedFilters.push(delayed)
        const items = [
          { id: 'late-trip', code: 'TRP-LATE', route: {}, status: 'ASSIGNED', isDashboardDelayed: true },
          ...(!delayed ? [{ id: 'on-time-trip', code: 'TRP-ON-TIME', route: {}, status: 'ASSIGNED' }] : []),
        ]
        return HttpResponse.json({ data: { items, total: items.length } })
      }),
    )

    const user = userEvent.setup()
    const { router } = renderDashboard({
      id: 'sa-1',
      email: 'superadmin@hired.com',
      name: 'Super Admin',
      isSuperAdmin: true,
      role: 'SUPER_ADMIN',
    })
    await user.click(await screen.findByTestId('kpi-card-delayed-trips'))

    expect(router.state.location.search).toBe('?delayed=true')
    expect(await screen.findByRole('button', { name: 'Delayed', pressed: true })).toBeInTheDocument()
    expect(await screen.findByText('TRP-LATE')).toBeInTheDocument()
    expect(screen.getByTestId('trip-card-late-trip')).toHaveTextContent('Delayed')
    expect(screen.queryByText('TRP-ON-TIME')).not.toBeInTheDocument()
    expect(requestedFilters).toContain('true')

    await user.click(screen.getByRole('button', { name: 'All Trips' }))
    await waitFor(() => expect(router.state.location.search).toBe(''))
    await waitFor(() => expect(requestedFilters.at(-1)).toBeNull())
    expect(await screen.findByText('TRP-ON-TIME')).toBeInTheDocument()
  })

  it('hides financial data and region switcher for single-region Operations Executive without canViewPrices', async () => {
    server.use(
      http.get('*/api/v1/staff/dashboard/overview', () =>
        HttpResponse.json({
          success: true,
          data: {
            date: '2026-11-27',
            generatedAt: '2026-11-27T10:00:00.000Z',
            role: 'OPERATIONS_EXECUTIVE',
            canViewPrices: false,
            regionScope: { mode: 'SCOPED', activeRegionId: null, assignedRegionIds: ['reg-ncr'] },
            summary: {
              operations: {
                todaysOrders: 8,
                activeTrips: 4,
                delayedTrips: 1,
                availableDrivers: 10,
                pendingOrders: 2,
                heldCreditOrders: 0,
                completedTripsToday: 3,
              },
            },
          },
        })
      ),
      http.get('*/api/v1/staff/dashboard/trips', () =>
        HttpResponse.json({
          success: true,
          data: {
            date: '2026-11-27',
            includeCompleted: false,
            page: 1,
            limit: 20,
            total: 1,
            totalPages: 1,
            items: [
              {
                id: 'trip-1',
                code: 'TRP-OPS-1',
                entityType: 'B2B',
                category: 'DELIVERY',
                b2cType: null,
                companyName: 'Acme Motors',
                driverName: 'Ramesh Kumar',
                driverCode: 'DRV-01',
                pickupAddress: 'Noida Yard',
                dropAddress: 'Gurugram Hub',
                pickupRegionId: 'reg-ncr',
                pickupRegionName: 'NCR',
                scheduledAt: '2026-11-27T04:00:00.000Z',
                etaMinutes: 40,
                status: 'ONGOING',
                isDelayed: true,
                hasOpenConcern: false,
                isBackdated: false,
                manualEvidence: false,
                distanceVerificationStatus: 'AWAITING_READING',
                discrepancyPercent: null,
                evidenceReviewStatus: 'COMPLETE',
                payoutHoldStatus: 'NONE',
              },
            ],
          },
        })
      )
    )

    renderDashboard({
      id: 'ops-1',
      email: 'ops@hired.com',
      name: 'Ops Exec',
      isSuperAdmin: false,
      role: 'OPERATIONS_EXECUTIVE',
      regions: ['NCR'],
      regionIds: ['reg-ncr'],
      canViewPrices: false,
    })

    expect(await screen.findByTestId('kpi-card-todays-orders')).toHaveTextContent('8')
    expect(screen.queryByLabelText('Select region')).not.toBeInTheDocument()
    expect(screen.getByTestId('static-region-badge')).toHaveTextContent('NCR')

    expect(await screen.findByTestId('trip-row-TRP-OPS-1')).toBeInTheDocument()
    expect(screen.queryByText('Amount')).not.toBeInTheDocument()
    expect(screen.queryByText(/Governance & Financial Oversight/i)).not.toBeInTheDocument()
  })

  it('shows the Admin regional reviews and sends region and B2C type to the trips API', async () => {
    const user = userEvent.setup()
    const mumbaiId = '22222222-2222-4222-8222-222222222222'
    const bengaluruId = '33333333-3333-4333-8333-333333333333'
    const tripRequests: URLSearchParams[] = []

    server.use(
      http.get('*/api/v1/staff/dashboard/overview', ({ request }) =>
        HttpResponse.json({
          success: true,
          data: {
            date: '2026-11-27',
            generatedAt: '2026-11-27T10:00:00.000Z',
            role: 'ADMIN',
            canViewPrices: true,
            regionScope: {
              mode: 'SCOPED',
              activeRegionId: new URL(request.url).searchParams.get('regionId'),
              assignedRegionIds: [mumbaiId, bengaluruId],
            },
            summary: {
              operations: {
                todaysOrders: 8,
                activeTrips: 4,
                delayedTrips: 1,
                availableDrivers: 10,
                pendingOrders: 2,
                heldCreditOrders: 3,
                completedTripsToday: 3,
              },
              hr: {
                driverLeads: 9,
                pendingDocVerification: 4,
                underReviewLeads: 5,
                availableDrivers: 10,
                pendingLeaveRequests: 2,
              },
              governance: { pendingApprovals: 5, overdueEscalations: 1, pendingBackdatedReviews: 2 },
            },
          },
        })
      ),
      http.get('*/api/v1/staff/dashboard/trips', ({ request }) => {
        const params = new URL(request.url).searchParams
        tripRequests.push(params)
        return HttpResponse.json({
          success: true,
          data: {
            date: params.get('date'),
            includeCompleted: false,
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 0,
            items: [],
          },
        })
      })
    )

    renderDashboard({
      id: 'admin-1',
      email: 'admin@hired.com',
      name: 'Regional Admin',
      isSuperAdmin: false,
      role: 'ADMIN',
      regionIds: [mumbaiId, bengaluruId],
    })

    expect(await screen.findByRole('heading', { name: 'Regional Administration' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Regional Reviews' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Approvals Queue (5)' })).toHaveAttribute('href', '/approvals')
    expect(screen.getByRole('link', { name: /Driver Documents to Verify 4/ })).toHaveAttribute('href', '/driver-onboarding')
    expect(screen.getByRole('link', { name: /Orders Held for Credit Review 3/ })).toHaveAttribute('href', '/orders')
    expect(screen.getByRole('link', { name: 'Open Total Trips' })).toHaveAttribute('href', '/trips')

    const region = screen.getByRole('combobox', { name: 'Select region' })
    expect(await within(region).findByRole('option', { name: 'Mumbai' })).toBeInTheDocument()
    expect(within(region).queryByRole('option', { name: 'Chennai' })).not.toBeInTheDocument()
    await user.selectOptions(region, mumbaiId)
    await user.selectOptions(screen.getByLabelText('Filter by entity type'), 'B2C')
    await user.selectOptions(screen.getByLabelText('Filter by B2C trip type'), 'ROUND_TRIP')
    await waitFor(() => {
      expect(Object.fromEntries(tripRequests.at(-1) ?? [])).toMatchObject({
        regionId: mumbaiId,
        entityType: 'B2C',
        b2cType: 'ROUND_TRIP',
        includeCompleted: 'false',
        page: '1',
      })
    })

    await user.selectOptions(screen.getByLabelText('Filter by entity type'), 'B2B')
    await waitFor(() => {
      expect(tripRequests.at(-1)?.get('entityType')).toBe('B2B')
      expect(tripRequests.at(-1)?.has('b2cType')).toBe(false)
    })
  })

  it('renders HR-tailored KPIs and availability without trips table or financial amounts', async () => {
    server.use(
      http.get('*/api/v1/staff/dashboard/overview', () =>
        HttpResponse.json({
          success: true,
          data: {
            date: '2026-11-27',
            generatedAt: '2026-11-27T10:00:00.000Z',
            role: 'HR',
            canViewPrices: false,
            regionScope: { mode: 'SCOPED', activeRegionId: null, assignedRegionIds: ['reg-ncr'] },
            summary: {
              hr: {
                driverLeads: 9,
                pendingDocVerification: 4,
                underReviewLeads: 5,
                availableDrivers: 18,
                pendingLeaveRequests: 3,
              },
            },
          },
        })
      )
    )

    renderDashboard({
      id: 'hr-1',
      email: 'hr@hired.com',
      name: 'HR Specialist',
      isSuperAdmin: false,
      role: 'HR',
      regions: ['NCR'],
      regionIds: ['reg-ncr'],
    })

    expect(await screen.findByTestId('kpi-card-hr-leads')).toHaveTextContent('9')
    expect(screen.getByTestId('kpi-card-hr-docs')).toHaveTextContent('4')
    expect(screen.getByTestId('kpi-card-hr-leaves')).toHaveTextContent('3')
    expect(screen.queryByText("Today's Trips")).not.toBeInTheDocument()
    expect(screen.getByText(/Onboarding & Recruitment Pipeline/i)).toBeInTheDocument()
  })

  it('renders Accounts-tailored financial KPIs without Driver Availability section', async () => {
    server.use(
      http.get('*/api/v1/staff/dashboard/overview', () =>
        HttpResponse.json({
          success: true,
          data: {
            date: '2026-11-27',
            generatedAt: '2026-11-27T10:00:00.000Z',
            role: 'ACCOUNTS',
            canViewPrices: true,
            regionScope: { mode: 'SCOPED', activeRegionId: null, assignedRegionIds: ['reg-ncr'] },
            summary: {
              finance: {
                pendingStatements: 2,
                payoutsHeldCount: 3,
                creditWarningCompanies: 2,
                creditExceededCompanies: 1,
                unbilledB2cTrips: 4,
                totalCreditExposure: 125000,
              },
              governance: {
                pendingApprovals: 5,
                overdueEscalations: 0,
                pendingBackdatedReviews: 0,
              },
            },
          },
        })
      )
    )

    renderDashboard({
      id: 'acc-1',
      email: 'accounts@hired.com',
      name: 'Accounts Lead',
      isSuperAdmin: false,
      role: 'ACCOUNTS',
      regions: ['NCR'],
      regionIds: ['reg-ncr'],
    })

    expect(await screen.findByTestId('kpi-card-acc-statements')).toHaveTextContent('2')
    expect(screen.getByText('Finance & Billing Command Center')).toBeInTheDocument()
    expect(screen.getByTestId('kpi-card-acc-payouts-held')).toHaveTextContent('3')
    expect(screen.getByTestId('kpi-card-acc-credit-exposure')).toHaveTextContent('₹1,25,000')
    expect(screen.getByText('Recent Billing Statements')).toBeInTheDocument()
    expect(screen.queryByText('Backdated Reviews')).not.toBeInTheDocument()
    expect(screen.queryByText('Driver Availability Overview')).not.toBeInTheDocument()
    expect(screen.queryByText('Delayed Trips')).not.toBeInTheDocument()
    expect(screen.queryByText('Odometer / GPS Discrepancies')).not.toBeInTheDocument()
    expect(screen.getByText('Pending Maker-Checker Approvals')).toBeInTheDocument()
  })

  it('shows error banner with working Retry button when overview fails', async () => {
    const user = userEvent.setup()
    let failOnce = true
    server.use(
      http.get('*/api/v1/staff/dashboard/overview', () => {
        if (failOnce) {
          failOnce = false
          return HttpResponse.json({ success: false, message: 'Server error' }, { status: 500 })
        }
        return HttpResponse.json({
          success: true,
          data: {
            date: '2026-11-27',
            generatedAt: '2026-11-27T10:00:00.000Z',
            role: 'SUPER_ADMIN',
            canViewPrices: true,
            regionScope: { mode: 'ALL', activeRegionId: null, assignedRegionIds: [] },
            summary: {
              operations: {
                todaysOrders: 5,
                activeTrips: 2,
                delayedTrips: 0,
                availableDrivers: 12,
                pendingOrders: 1,
                heldCreditOrders: 0,
                completedTripsToday: 1,
              },
            },
          },
        })
      })
    )

    renderDashboard({
      id: 'sa-1',
      email: 'superadmin@hired.com',
      name: 'Super Admin',
      isSuperAdmin: true,
      role: 'SUPER_ADMIN',
    })

    expect(await screen.findByText('Unable to load operational metrics')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    await waitFor(() => {
      expect(screen.getByTestId('kpi-card-todays-orders')).toHaveTextContent('5')
    })
  })
})
