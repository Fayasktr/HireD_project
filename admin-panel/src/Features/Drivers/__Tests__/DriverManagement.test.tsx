import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { INITIAL_REGIONS, resetTestDatabase } from '@/Test/Handlers'
import { resetDriverTestStore } from '@/Features/Drivers/Api/DriverApi'
import { DRIVER_ENDPOINTS } from '../Api/DriverEndpoints'
import { REFERENCE_ONBOARDING_DRIVERS } from '@/Features/Drivers/Api/ReferenceDrivers'
import { DriverProfile } from '../Components/DriverProfile'

function renderApp(initialPath = '/drivers') {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  const memoryRouter = createMemoryRouter(routes, {
    initialEntries: [initialPath],
  })

  const renderResult = render(
    <QueryClientProvider client={testQueryClient}>
      <RouterProvider router={memoryRouter} />
    </QueryClientProvider>
  )

  return {
    ...renderResult,
    queryClient: testQueryClient,
    router: memoryRouter,
  }
}

describe('Driver Management Suite (Fleet Directory & Onboarding KYC Desk)', () => {
  beforeEach(() => {
    resetTestDatabase()
    resetDriverTestStore()
    useAuthStore.getState().clearSession()

    // Sign in an active operations admin
    useAuthStore.getState().setSession({
      accessToken: 'valid_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_001',
        email: 'admin@hired.com',
        name: 'Fleet Ops Admin',
        role: 'admin',
        isSuperAdmin: false,
      },
    })
  })

  describe('Driver Fleet Directory (/drivers)', () => {
    it('renders fleet directory with KPI summary cards and driver table', async () => {
      renderApp('/drivers')

      expect(await screen.findByRole('heading', { name: /Driver Fleet Directory/i })).toBeInTheDocument()

      // KPI Metrics Cards
      expect(screen.getByText('Total Fleet Drivers')).toBeInTheDocument()
      expect(screen.getByText('Active On-Duty Fleet')).toBeInTheDocument()
      expect(screen.getByText('Suspended Accounts')).toBeInTheDocument()
      expect(screen.getByText('Onboarding Pipeline')).toBeInTheDocument()

      // Table drivers from reference seed
      expect(await screen.findByText('Sunil Kulkarni')).toBeInTheDocument()
      expect(screen.getByText('DRV-1001')).toBeInTheDocument()
      expect(screen.getByText('Anjali Nair')).toBeInTheDocument()
      expect(screen.getByText('Rajesh Varma')).toBeInTheDocument()
    })

    it('shows HR driver leave requests with scheduling access and admin-only review', async () => {
      const user = userEvent.setup()
      useAuthStore.getState().setSession({
        accessToken: 'valid_hr_token',
        expiresIn: 900,
        admin: {
          id: 'hr_001',
          email: 'hr@hired.com',
          name: 'Fleet HR Specialist',
          role: 'HR',
          isSuperAdmin: false,
        },
      })
      server.use(
        http.get(DRIVER_ENDPOINTS.LEAVE_REQUESTS, () => HttpResponse.json({
          data: {
            items: [{
              id: 'leave-1',
              driverId: 'drv-101',
              forDate: '2026-12-03',
              responseStatus: 'NO',
              requestStatus: 'PENDING',
              reason: 'Family appointment',
              createdAt: '2026-12-02T10:00:00.000Z',
              updatedAt: '2026-12-02T10:00:00.000Z',
              driver: { id: 'drv-101', driverCode: 'DRV-1001', fullName: 'Sunil Kulkarni' },
            }],
            pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
          },
        })),
      )

      renderApp('/drivers')
      await user.click(await screen.findByRole('button', { name: 'Daily Availability & Leave Requests' }))

      const row = await screen.findByRole('row', { name: /Sunil Kulkarni.*Family appointment/i })
      expect(within(row).getAllByText('Awaiting Admin')).toHaveLength(2)
      expect(within(row).queryByRole('button', { name: /^(Approve|Reject)$/i })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Configure Schedule' })).toBeInTheDocument()
    })

    it('filters drivers by search query', async () => {
      const user = userEvent.setup()
      renderApp('/drivers')

      expect(await screen.findByText('Sunil Kulkarni')).toBeInTheDocument()

      const searchInput = screen.getByPlaceholderText(/Search code, name, plate/i)
      await user.type(searchInput, 'Sunil')

      await waitFor(() => {
        expect(screen.getByText('Sunil Kulkarni')).toBeInTheDocument()
        expect(screen.queryByText('Anjali Nair')).not.toBeInTheDocument()
        expect(screen.queryByText('Rajesh Varma')).not.toBeInTheDocument()
      })

      await user.clear(searchInput)
      await waitFor(() => {
        expect(screen.getByText('Anjali Nair')).toBeInTheDocument()
      })
    })

    it('filters drivers by status tabs and vehicle type dropdown in filter drawer', async () => {
      const user = userEvent.setup()
      renderApp('/drivers')

      expect(await screen.findByText('Sunil Kulkarni')).toBeInTheDocument()

      // Open filter drawer
      const filterBtn = screen.getByRole('button', { name: /Filter drivers/i })
      await user.click(filterBtn)

      // Filter by SUSPENDED tab in drawer
      const suspendedTab = screen.getByRole('button', { name: /^Suspended$/i })
      await user.click(suspendedTab)

      // Click Apply Filters
      const applyBtn = screen.getByRole('button', { name: /Apply Filters/i })
      await user.click(applyBtn)

      await waitFor(() => {
        expect(screen.getByText('Rajesh Varma')).toBeInTheDocument()
        expect(screen.queryByText('Sunil Kulkarni')).not.toBeInTheDocument()
      })

      // Switch back to All Fleet via drawer
      await user.click(screen.getByRole('button', { name: /Filter drivers/i }))
      const allTab = screen.getByRole('button', { name: /^All Fleet$/i })
      await user.click(allTab)
      await user.click(screen.getByRole('button', { name: /Apply Filters/i }))

      await waitFor(() => {
        expect(screen.getByText('Sunil Kulkarni')).toBeInTheDocument()
      })

      // Filter by Vehicle Type: select Van via drawer
      await user.click(screen.getByRole('button', { name: /Filter drivers/i }))
      const vehicleSelect = screen.getByRole('combobox', { name: /Vehicle Type/i })
      await user.selectOptions(vehicleSelect, 'VAN')
      await user.click(screen.getByRole('button', { name: /Apply Filters/i }))

      await waitFor(() => {
        expect(screen.getByText('Faisal Mohammed')).toBeInTheDocument()
        expect(screen.queryByText('Sunil Kulkarni')).not.toBeInTheDocument()
      })
    })

    it('filters fleet by availability date, excluding off-duty, busy, and suspended drivers', async () => {
      const user = userEvent.setup()
      renderApp('/drivers')

      expect(await screen.findByText('Sunil Kulkarni')).toBeInTheDocument()
      expect(screen.getByText('Anjali Nair')).toBeInTheDocument()
      expect(screen.getByText('Rajesh Varma')).toBeInTheDocument()

      // Open filter drawer
      const filterBtn = screen.getByRole('button', { name: /Filter drivers/i })
      await user.click(filterBtn)

      // Select date 2026-10-28 (Sunil is off-duty on 2026-10-28 & 2026-10-29, Rajesh is SUSPENDED)
      const dateInput = screen.getByLabelText(/Filter by available date/i)
      await user.type(dateInput, '2026-10-28')

      // Apply Filters
      const applyBtn = screen.getByRole('button', { name: /Apply Filters/i })
      await user.click(applyBtn)

      await waitFor(() => {
        expect(screen.getByTestId('availability-date-banner')).toBeInTheDocument()
        expect(screen.getByText('Anjali Nair')).toBeInTheDocument()
        expect(screen.queryByText('Sunil Kulkarni')).not.toBeInTheDocument()
        expect(screen.queryByText('Rajesh Varma')).not.toBeInTheDocument()
      })
    })

    it('clears date filter and restores all fleet drivers', async () => {
      const user = userEvent.setup()
      renderApp('/drivers')

      expect(await screen.findByText('Sunil Kulkarni')).toBeInTheDocument()

      // Open filter drawer
      const filterBtn = screen.getByRole('button', { name: /Filter drivers/i })
      await user.click(filterBtn)

      const dateInput = screen.getByLabelText(/Filter by available date/i)
      await user.type(dateInput, '2026-10-28')

      const applyBtn = screen.getByRole('button', { name: /Apply Filters/i })
      await user.click(applyBtn)

      await waitFor(() => {
        expect(screen.queryByText('Sunil Kulkarni')).not.toBeInTheDocument()
      })

      // Click reset date button
      const clearBtn = screen.getByRole('button', { name: /Reset date/i })
      await user.click(clearBtn)

      await waitFor(() => {
        expect(screen.queryByTestId('availability-date-banner')).not.toBeInTheDocument()
        expect(screen.getByText('Sunil Kulkarni')).toBeInTheDocument()
        expect(screen.getByText('Anjali Nair')).toBeInTheDocument()
      })
    })

    it('shows completed trips, the first two operating regions, and a count of the rest', async () => {
      server.use(http.get(DRIVER_ENDPOINTS.ROSTER, () => HttpResponse.json({
        data: {
          drivers: [{
            id: 'drv-101',
            driverCode: 'DRV-1001',
            fullName: 'Sunil Kulkarni',
            status: 'ACTIVE',
            zone: 'Kochi',
            preferredZones: ['Kochi', 'Alappuzha', 'Thrissur', 'Angamaly'],
            fleetStats: { hasOngoingTrip: true, activeTripsCount: 2, completedTripsCount: 37 },
          }],
        },
      })))

      renderApp('/drivers')

      const card = within(await screen.findByRole('link', { name: 'Sunil Kulkarni (DRV-1001)' }))
      expect(card.getByText('37 Trips')).toBeInTheDocument()
      expect(card.getByText('Kochi')).toBeInTheDocument()
      expect(card.getByText('Alappuzha')).toBeInTheDocument()
      expect(card.getByText('+2')).toHaveAttribute('title', 'Thrissur, Angamaly')
      expect(card.queryByText('Thrissur', { exact: true })).not.toBeInTheDocument()
    })

    it('returns to the fleet directory from a driver profile', async () => {
      const user = userEvent.setup()
      const { router } = renderApp('/drivers/drv-101')

      await user.click(await screen.findByRole('link', { name: /Back to Fleet Directory/i }))

      expect(router.state.location.pathname).toBe('/drivers')
      expect(await screen.findByRole('link', { name: 'Sunil Kulkarni (DRV-1001)' })).toBeInTheDocument()
    })

    it('opens a full driver profile, scopes trips and payroll to that driver, and follows a trip link', async () => {
      const driverId = 'drv-101'
      const trip = {
        id: 'driver-history-trip',
        code: 'TRP-HISTORY',
        status: 'CLOSED',
        timing: { scheduledAt: '2026-11-10T04:30:00.000Z' },
        route: { pickupAddress: 'Kakkanad', dropAddress: 'Aluva' },
      }
      server.use(
        http.get(DRIVER_ENDPOINTS.DRIVER_BY_ID(driverId), () => HttpResponse.json({
          data: {
            driver: { id: driverId, fullName: 'Sunil Kulkarni', driverType: 'SALARIED', monthlySalary: '35000.00' },
            fleetReadiness: { totalTripsCount: 42, totalCompletedTripsCount: 37, activeOngoingTripsCount: 1 },
          },
        })),
        http.get('/api/v1/staff/drivers/payouts/monthly/:id', ({ params, request }) => {
          const month = new URL(request.url).searchParams.get('month')
          if (params.id !== driverId || month !== new Date().toISOString().slice(0, 7)) {
            return new HttpResponse(null, { status: 400 })
          }
          return HttpResponse.json({ data: { totalTripEarnings: '1200.00' } })
        }),
        http.get('/api/v1/staff/trips', ({ request }) => {
          const query = new URL(request.url).searchParams
          if (query.get('driverId') !== driverId || query.get('includeCompleted') !== 'true') {
            return new HttpResponse(null, { status: 400 })
          }
          return HttpResponse.json({ data: { trips: [trip] } })
        }),
        http.get(`/api/v1/staff/trips/${trip.id}`, () => HttpResponse.json({ data: trip })),
      )

      const user = userEvent.setup()
      const { router } = renderApp('/drivers')
      const driverCard = await screen.findByRole('link', { name: 'Sunil Kulkarni (DRV-1001)' })
      expect(screen.queryByRole('button', { name: /view profile/i })).not.toBeInTheDocument()
      await user.click(within(driverCard).getByText('Trips Completed'))
      expect(router.state.location.pathname).toBe('/drivers/drv-101')

      expect(await screen.findByRole('heading', { name: 'Sunil Kulkarni' })).toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 1, name: 'Driver Details' })).toBeInTheDocument()
      expect(screen.getByText('₹35,000.00')).toBeInTheDocument()
      expect(screen.getByText('Total Trips').parentElement).toHaveTextContent('42')
      expect(screen.getByText('Completed Trips').parentElement).toHaveTextContent('37')
      expect(screen.getByText('Ongoing Trips').parentElement).toHaveTextContent('1')
      expect(await screen.findByText('₹1,200.00')).toBeInTheDocument()
      expect(await screen.findByText('Aluva')).toBeInTheDocument()
      await user.click(screen.getByRole('link', { name: 'TRP-HISTORY' }))

      expect(router.state.location.pathname).toBe(`/trips/${trip.id}`)
      expect(await screen.findByRole('button', { name: 'Back to Trips' })).toBeInTheDocument()
    })

    it('shows HR the driver profile and skips trip and payroll requests', async () => {
      const admin = useAuthStore.getState().admin!
      useAuthStore.getState().setSession({
        accessToken: 'valid_hr_token',
        expiresIn: 900,
        admin: { ...admin, role: 'HR' },
      })
      const requests: string[] = []
      server.use(
        http.get('/api/v1/staff/trips', ({ request }) => {
          requests.push(request.url)
          return new HttpResponse(null, { status: 403 })
        }),
        http.get('/api/v1/staff/drivers/payouts/monthly/:id', ({ request }) => {
          requests.push(request.url)
          return new HttpResponse(null, { status: 403 })
        }),
      )

      renderApp('/drivers/drv-101')
      expect(await screen.findByRole('heading', { name: 'Sunil Kulkarni' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'KYC Documents' })).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Trip history' })).not.toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Compensation' })).not.toBeInTheDocument()
      expect(requests).toEqual([])
    })

    it('withholds KYC and bank details from operations staff', async () => {
      const admin = useAuthStore.getState().admin!
      useAuthStore.getState().setSession({
        accessToken: 'valid_ops_token',
        expiresIn: 900,
        admin: { ...admin, role: 'OPERATIONS_EXECUTIVE' },
      })

      renderApp('/drivers/drv-101')

      expect(await screen.findByRole('heading', { name: 'Sunil Kulkarni' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'KYC Documents' })).not.toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Direct Settlement Details' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Suspend Account' })).not.toBeInTheDocument()
    })

    it('opens the driver page by keyboard and inspects KYC and availability', async () => {
      const user = userEvent.setup()
      const { router } = renderApp('/drivers')
      const card = await screen.findByRole('link', { name: 'Sunil Kulkarni (DRV-1001)' })
      card.focus()
      await user.keyboard('{Enter}')

      expect(router.state.location.pathname).toBe('/drivers/drv-101')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(await screen.findByRole('heading', { name: 'Sunil Kulkarni' })).toBeInTheDocument()
      expect(screen.getByText('Direct Settlement Details')).toBeInTheDocument()
      expect(screen.queryByText('Assigned Fleet Vehicle')).not.toBeInTheDocument()

      // Check KYC Documents tab
      const kycTab = screen.getByRole('button', { name: /KYC Documents/i })
      await user.click(kycTab)
      expect(screen.getByText('Verified KYC Document Compliance')).toBeInTheDocument()
      expect((await screen.findAllByText('Verified')).length).toBeGreaterThan(0)

      // Test inspecting a verified document in the modal viewer
      const viewDocButtons = screen.getAllByRole('button', { name: /View Details|View Document/i })
      expect(viewDocButtons.length).toBeGreaterThan(0)
      await user.click(viewDocButtons[0])

      // Document modal opens showing document preview without open original/download buttons
      expect(await screen.findByText('Verified document for driver Sunil Kulkarni')).toBeInTheDocument()
      const docModal = screen.getByText('Verified document for driver Sunil Kulkarni').closest('[role="dialog"]') as HTMLElement
      expect(within(docModal).queryByRole('link', { name: /Open Original/i })).not.toBeInTheDocument()
      expect(within(docModal).queryByRole('link', { name: /Download/i })).not.toBeInTheDocument()

      // Close document preview modal
      const closeDocModalBtn = within(docModal).getByRole('button', { name: 'Close' })
      await user.click(closeDocModalBtn)
      await waitFor(() => {
        expect(screen.queryByText('Verified document for driver Sunil Kulkarni')).not.toBeInTheDocument()
      })

      // Check Availability & Shifts tab
      const calendarTab = screen.getByRole('button', { name: /Availability & Shifts/i })
      await user.click(calendarTab)
      expect(screen.getByText(/Availability Schedule & Reserved Shifts/i)).toBeInTheDocument()
      expect(screen.getByText(/Marked Unavailable/i)).toBeInTheDocument()
    })

    it('suspends an active driver with mandatory audit justification (>= 10 chars)', async () => {
      const user = userEvent.setup()
      renderApp('/drivers')

      expect(await screen.findByText('Sunil Kulkarni')).toBeInTheDocument()

      await user.click(await screen.findByRole('link', { name: 'Sunil Kulkarni (DRV-1001)' }))
      const suspendAccountBtn = await screen.findByRole('button', { name: /Suspend Account/i })
      await user.click(suspendAccountBtn)

      // Modal opens
      expect(await screen.findByText('Suspend Driver Account')).toBeInTheDocument()

      const submitBtn = screen.getByRole('button', { name: /Suspend Driver/i })
      expect(submitBtn).toBeDisabled()

      const reasonInput = screen.getByLabelText(/Mandatory Suspension Audit Reason/i)
      // Short reason (< 10 chars)
      await user.type(reasonInput, 'Bad')
      expect(submitBtn).toBeDisabled()

      // Valid reason (>= 10 chars)
      await user.type(reasonInput, ' behavior and repeated customer complaints')
      expect(submitBtn).toBeEnabled()

      await user.click(submitBtn)

      await screen.findByRole('button', { name: 'Reactivate Driver' })
      await user.click(screen.getByRole('link', { name: /Back to Fleet Directory/i }))

      // Verify the refreshed directory status
      await waitFor(() => {
        const list = screen.getByTestId('drivers-list')
        const updatedCard = within(list).getByText('DRV-1001').closest('[data-testid^="driver-card"]') as HTMLElement
        expect(within(updatedCard).getByText('Suspended')).toBeInTheDocument()
      })
    })

    it('reactivates a suspended driver', async () => {
      const user = userEvent.setup()
      renderApp('/drivers')

      await user.click(await screen.findByRole('link', { name: 'Rajesh Varma (DRV-1003)' }))
      const reactivateBtn = await screen.findByRole('button', { name: /Reactivate Driver/i })
      await user.click(reactivateBtn)

      // Modal opens
      expect(await screen.findByText('Reactivate Driver Account')).toBeInTheDocument()
      const confirmBtn = screen.getByRole('button', { name: /Confirm Reactivation/i })
      await user.click(confirmBtn)

      await screen.findByRole('button', { name: 'Suspend Account' })
      await user.click(screen.getByRole('link', { name: /Back to Fleet Directory/i }))

      // Verify the refreshed directory status
      await waitFor(() => {
        const list = screen.getByTestId('drivers-list')
        const updatedCard = within(list).getByText('DRV-1003').closest('[data-testid^="driver-card"]') as HTMLElement
        expect(within(updatedCard).getByText('Active')).toBeInTheDocument()
      })
    })
  })

  describe('Driver Onboarding & Document Verification Desk (/driver-onboarding)', () => {
    it('renders onboarding queue with KPI metrics and applicant items', async () => {
      renderApp('/driver-onboarding')

      expect(await screen.findByRole('heading', { name: /Driver Onboarding Desk/i })).toBeInTheDocument()

      // KPI Metrics Cards
      expect(screen.getByText('Pending Verification')).toBeInTheDocument()
      expect(screen.getByText('New Applications')).toBeInTheDocument()
      expect(screen.getByText('Waiting for Re-upload')).toBeInTheDocument()

      // Applicants from reference seed
      expect(await screen.findByText('Ramesh Pillai')).toBeInTheDocument()
      expect(screen.getByText('DRV-ONB-101')).toBeInTheDocument()
      expect(screen.getByText('Manoj Kumar')).toBeInTheDocument()
      expect(screen.getByText('4/7 Approved')).toBeInTheDocument()
    })

    it('sends the selected region to the server and resets pagination to use the filtered totals', async () => {
      const user = userEvent.setup()
      const mumbai = INITIAL_REGIONS.find((region) => region.name === 'Mumbai')!
      const [first, match] = REFERENCE_ONBOARDING_DRIVERS
      const requests: Array<{ page: string | null; regions: string | null }> = []
      useAuthStore.getState().setSession({
        accessToken: 'valid_super_admin_token',
        expiresIn: 900,
        admin: { id: 'super_001', name: 'Super Admin', email: 'super@hired.com', role: 'SUPER_ADMIN', isSuperAdmin: true },
      })
      server.use(http.get(DRIVER_ENDPOINTS.ONBOARDING, ({ request }) => {
        const params = new URL(request.url).searchParams
        const page = params.get('page')
        const regions = params.get('regions')
        requests.push({ page, regions })
        return HttpResponse.json({
          data: {
            drivers: regions === mumbai.id || page === '2' ? [match] : [first],
            pagination: { total: regions ? 1 : 11, totalPages: regions ? 1 : 2 },
          },
        })
      }))

      renderApp('/driver-onboarding')
      expect(await screen.findByText(first.fullName)).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Next page' }))
      await waitFor(() => expect(requests).toContainEqual({ page: '2', regions: null }))
      await user.click(screen.getByRole('button', { name: 'Filter applicants by region' }))
      await user.click(await screen.findByRole('checkbox', { name: /Mumbai/i }))

      await screen.findByText('Showing 1–1 of 1 applicants')
      expect(requests).toContainEqual({ page: '1', regions: mumbai.id })
      expect(screen.getByText(match.fullName)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
    })

    it('uses the re-upload summary as a filter and shows who needs to act', async () => {
      const user = userEvent.setup()
      renderApp('/driver-onboarding')
      await screen.findByText('Manoj Kumar')
      await user.click(screen.getByRole('button', { name: /Waiting for Re-upload/ }))

      const card = await screen.findByRole('article', { name: 'Manoj Kumar' })
      expect(within(card).getByText('Driver')).toBeInTheDocument()
      expect(within(card).getByText('Re-upload rejected documents')).toBeInTheDocument()
      expect(within(card).getByRole('button', { name: /View KYC/ })).toBeInTheDocument()
      expect(screen.queryByText('Ramesh Pillai')).not.toBeInTheDocument()
    })

    it('distinguishes a list request failure from zero matches and recovers on retry', async () => {
      const user = userEvent.setup()
      server.use(http.get(DRIVER_ENDPOINTS.ONBOARDING, () => new HttpResponse(null, { status: 503 }), { once: true }))

      renderApp('/driver-onboarding')
      expect(await screen.findByText('Couldn’t load onboarding applications')).toBeInTheDocument()
      expect(screen.queryByText('No onboarding applications yet')).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Retry' }))
      expect(await screen.findByText('Ramesh Pillai')).toBeInTheDocument()

      await user.type(screen.getByRole('textbox', { name: 'Search onboarding applicants' }), 'no matching applicant')
      expect(await screen.findByText('No matching applications')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Clear search and filters' }))
      expect(await screen.findByText('Ramesh Pillai')).toBeInTheDocument()
    })

    it('offers a retry when the drawer cannot load verification documents', async () => {
      const user = userEvent.setup()
      server.use(http.get('/api/v1/staff/driver-onboarding/:driverId/documents', () => new HttpResponse(null, { status: 503 }), { once: true }))

      renderApp('/driver-onboarding')
      await user.click(await screen.findByRole('button', { name: /(?:Review|View) KYC for Ramesh Pillai/ }))
      const drawer = screen.getByRole('dialog', { name: /KYC review for Ramesh Pillai/ })

      expect(await within(drawer).findByText('Couldn’t load verification documents')).toBeInTheDocument()
      expect(within(drawer).getByRole('button', { name: 'Save review' })).toBeDisabled()
      expect(within(drawer).queryByText('Document not uploaded yet')).not.toBeInTheDocument()
      await user.click(within(drawer).getByRole('button', { name: 'Retry' }))
      expect(await within(drawer).findByText('Document Inspection Checklist (7 Items)')).toBeInTheDocument()
    })

    it('displays summary metrics matching pending_verification, on_boardings, and re-uploads from API response', async () => {
      server.use(
        http.get(DRIVER_ENDPOINTS.ONBOARDING, () => {
          return HttpResponse.json({
            success: true,
            statusCode: 200,
            message: 'Drivers directory retrieved successfully.',
            data: {
              drivers: [],
              pagination: {
                page: 1,
                limit: 10,
                total: 0,
                totalPages: 0,
                hasNextPage: false,
                hasPrevPage: false,
              },
              summary: {
                pending_verification: 15,
                on_boardings: 24,
                're-uploads': 7,
              },
            },
            meta: {
              timestamp: '2026-10-28T19:50:42.839Z',
              requestId: 'test-req-summary-1',
            },
          })
        })
      )

      renderApp('/driver-onboarding')

      expect(await screen.findByRole('heading', { name: /Driver Onboarding Desk/i })).toBeInTheDocument()

      expect(await screen.findByText('15')).toBeInTheDocument()
      expect(await screen.findByText('24')).toBeInTheDocument()
      expect(await screen.findByText('7')).toBeInTheDocument()

      const pendingCard = screen.getByText('Pending Verification').closest('div')
      expect(within(pendingCard!).getByText('15')).toBeInTheDocument()

      const newOnboardingCard = screen.getByText('New Applications').closest('div')
      expect(within(newOnboardingCard!).getByText('24')).toBeInTheDocument()

      const reuploadCard = screen.getByText('Waiting for Re-upload').closest('div')
      expect(within(reuploadCard!).getByText('7')).toBeInTheDocument()
    })

    it('filters applicant queue by search and status tabs', async () => {
      const user = userEvent.setup()
      renderApp('/driver-onboarding')

      expect(await screen.findByText('Ramesh Pillai')).toBeInTheDocument()

      const searchInput = screen.getByPlaceholderText(/Search by code, name, phone/i)
      await user.type(searchInput, 'Ramesh')

      await waitFor(() => {
        expect(screen.getByText('Ramesh Pillai')).toBeInTheDocument()
        expect(screen.queryByText('Manoj Kumar')).not.toBeInTheDocument()
      })

      await user.clear(searchInput)
      await waitFor(() => {
        expect(screen.getByText('Manoj Kumar')).toBeInTheDocument()
      })
    })

    it('searches applicants by driver code, phone number, and email with debouncing', async () => {
      const user = userEvent.setup()
      renderApp('/driver-onboarding')

      expect(await screen.findByText('Ramesh Pillai')).toBeInTheDocument()

      const searchInput = screen.getByPlaceholderText(/Search by code, name, phone, or email/i)

      // 1. Search by driver code
      await user.type(searchInput, 'DRV-ONB-102')
      await waitFor(() => {
        expect(screen.getByText('Manoj Kumar')).toBeInTheDocument()
        expect(screen.queryByText('Ramesh Pillai')).not.toBeInTheDocument()
      })

      // 2. Clear and search by phone number
      await user.clear(searchInput)
      await user.type(searchInput, '9847112233')
      await waitFor(() => {
        expect(screen.getByText('Ramesh Pillai')).toBeInTheDocument()
        expect(screen.queryByText('Manoj Kumar')).not.toBeInTheDocument()
      })

      // 3. Clear and search by email address
      await user.clear(searchInput)
      await user.type(searchInput, 'deepu.thomas@gmail.com')
      await waitFor(() => {
        expect(screen.getByText('Deepu Thomas')).toBeInTheDocument()
        expect(screen.queryByText('Ramesh Pillai')).not.toBeInTheDocument()
      })
    })

    it('filters applicant queue using the filter drawer by application status', async () => {
      const user = userEvent.setup()
      renderApp('/driver-onboarding')

      expect(await screen.findByText('Ramesh Pillai')).toBeInTheDocument()

      // Open filter drawer
      const filterBtn = screen.getByRole('button', { name: /Filter applications/i })
      await user.click(filterBtn)

      expect(await screen.findByRole('heading', { name: /Filter Applications/i })).toBeInTheDocument()

      // Select application status
      const statusSelect = screen.getByLabelText(/Application Status/i)
      await user.selectOptions(statusSelect, 'PENDING_REVIEW')

      // Click Apply Filters
      const applyBtn = screen.getByRole('button', { name: /Apply Filters/i })
      await user.click(applyBtn)

      // Drawer closes, active filter tags render
      await waitFor(() => {
        expect(screen.getByText(/Status: Awaiting Verification/i)).toBeInTheDocument()
      })

      // Verify pending review applicants are visible, other statuses are not
      expect(screen.getByText('Ramesh Pillai')).toBeInTheDocument()
      expect(screen.queryByText('Akhil George')).not.toBeInTheDocument()

      // Click Clear all
      const clearAllBtn = screen.getByRole('button', { name: /Clear all/i })
      await user.click(clearAllBtn)

      await waitFor(() => {
        expect(screen.queryByText(/Status: Awaiting Verification/i)).not.toBeInTheDocument()
        expect(screen.getByText('Akhil George')).toBeInTheDocument()
      })
    })

    it('renders onboarding pagination bar and supports page navigation and limit change via filter drawer', async () => {
      const user = userEvent.setup()
      renderApp('/driver-onboarding')

      expect(await screen.findByText('Ramesh Pillai')).toBeInTheDocument()

      // Pagination bar is visible
      const paginationBar = await screen.findByTestId('onboarding-pagination')
      expect(paginationBar).toBeInTheDocument()

      // Showing X to Y of Z applicants
      expect(within(paginationBar).getByText(/Showing/i)).toBeInTheDocument()
      expect(within(paginationBar).getByText(/applicants/i)).toBeInTheDocument()

      // Previous button is initially disabled on page 1
      const prevBtn = within(paginationBar).getByRole('button', { name: /Previous page/i })
      expect(prevBtn).toBeDisabled()

      // Open filter drawer to change per-page limit
      const filterBtn = screen.getByRole('button', { name: /Filter applications/i })
      await user.click(filterBtn)

      expect(await screen.findByRole('heading', { name: /Filter Applications/i })).toBeInTheDocument()
      const limitGroup = screen.getByRole('group', { name: /Applicants Per Page/i })
      const limit6Btn = within(limitGroup).getByRole('button', { name: '6' })
      await user.click(limit6Btn)

      // Apply filters
      const applyBtn = screen.getByRole('button', { name: /Apply Filters/i })
      await user.click(applyBtn)

      // Active chip shows Per Page: 6
      await waitFor(() => {
        expect(screen.getByText(/Per Page: 6/i)).toBeInTheDocument()
      })
    })

    it('opens 6-item KYC inspection drawer and shows locked activation gate when documents incomplete', async () => {
      const user = userEvent.setup()
      renderApp('/driver-onboarding')

      expect(await screen.findByText('Ramesh Pillai')).toBeInTheDocument()

      // Open drawer for Ramesh Pillai (has 4/6 approved, 2 pending)
      const row = screen.getByText('DRV-ONB-101').closest('[data-testid^="applicant-card"]') as HTMLElement
      const reviewBtn = within(row).getByRole('button', { name: /(?:Review|View) KYC/i })
      await user.click(reviewBtn)

      expect(await screen.findByText('Document Inspection Checklist (7 Items)')).toBeInTheDocument()
      expect(screen.getByText('5 of 7 Documents Approved')).toBeInTheDocument()

      // Verify the 6 required items are listed
      expect(screen.getByText('Police Clearance Certificate (PCC)')).toBeInTheDocument()
      expect(screen.getByText('Permanent Account Number (PAN)')).toBeInTheDocument()
      expect(screen.getByText('Aadhaar Card (Front Face)')).toBeInTheDocument()
      expect(screen.getByText('Aadhaar Card (Back / Address)')).toBeInTheDocument()
      expect(screen.getByText('Commercial Driving Licence (Front)')).toBeInTheDocument()
      expect(screen.getByText('Commercial Driving Licence (Back)')).toBeInTheDocument()

      // Verification button must be disabled
      const submitBtn = screen.getByRole('button', { name: /Save review/i })
      expect(submitBtn).toBeDisabled()
    })

    it('approves a pending document and unlocks activation gate when all 6 approved', async () => {
      const user = userEvent.setup()
      renderApp('/driver-onboarding')

      // Deepu Thomas (DRV-ONB-103) has all 6 documents approved in seed
      expect(await screen.findByText('Deepu Thomas')).toBeInTheDocument()

      const row = screen.getByText('DRV-ONB-103').closest('[data-testid^="applicant-card"]') as HTMLElement
      const reviewBtn = within(row).getByRole('button', { name: /(?:Review|View) KYC/i })
      await user.click(reviewBtn)

      expect(await screen.findByText('Document Inspection Checklist (7 Items)')).toBeInTheDocument()
      expect(screen.getByText('7 of 7 Documents Approved')).toBeInTheDocument()

      // Verification button should now be enabled
      const submitBtn = screen.getByRole('button', { name: 'Activate driver' })
      expect(submitBtn).toBeEnabled()

      // Activate the verified driver
      await user.click(submitBtn)

      // Verified active status badge in card list
      await waitFor(() => {
        const list = screen.getByTestId('onboarding-list')
        const updatedRow = within(list).getByText('DRV-ONB-103').closest('[data-testid^="applicant-card"]') as HTMLElement
        expect(within(updatedRow).getByText('Active')).toBeInTheDocument()
      })
    })

    it('opens First-Week Availability modal for HR after activating a driver and saves schedule', async () => {
      const user = userEvent.setup()
      useAuthStore.getState().setSession({
        accessToken: 'valid_hr_token',
        expiresIn: 900,
        admin: {
          id: 'hr_001',
          email: 'hr@hired.com',
          name: 'Fleet HR Specialist',
          role: 'HR',
          isSuperAdmin: false,
        },
      })

      renderApp('/driver-onboarding')

      expect(await screen.findByText('Deepu Thomas')).toBeInTheDocument()
      const row = screen.getByText('DRV-ONB-103').closest('[data-testid^="applicant-card"]') as HTMLElement
      await user.click(within(row).getByRole('button', { name: /(?:Review|View) KYC/i }))

      const submitBtn = await screen.findByRole('button', { name: 'Activate driver' })
      await user.click(submitBtn)

      expect(await screen.findByText('Configure First-Week Availability')).toBeInTheDocument()
      const saveScheduleBtn = screen.getByRole('button', { name: /Save First-Week Schedule/i })
      await user.click(saveScheduleBtn)

      await waitFor(() => {
        expect(screen.queryByText('Configure First-Week Availability')).not.toBeInTheDocument()
      })
    })

    it('rejects a document with mandatory justification (>= 5 chars)', async () => {
      const user = userEvent.setup()
      renderApp('/driver-onboarding')

      expect(await screen.findByText('Ramesh Pillai')).toBeInTheDocument()

      // Open drawer for Ramesh Pillai
      const row = screen.getByText('DRV-ONB-101').closest('[data-testid^="applicant-card"]') as HTMLElement
      const reviewBtn = within(row).getByRole('button', { name: /(?:Review|View) KYC/i })
      await user.click(reviewBtn)

      expect(await screen.findByText('Document Inspection Checklist (7 Items)')).toBeInTheDocument()

      // Click Reject on Aadhaar Card (Back / Address)
      const aadhaarBackHeader = screen.getByText('Aadhaar Card (Back / Address)')
      const aadhaarCard = aadhaarBackHeader.closest('div[class*="border"]') as HTMLElement
      const rejectBtn = within(aadhaarCard).getByRole('button', { name: /Reject/i })
      await user.click(rejectBtn)

      // Reject Document Modal opens
      expect(await screen.findByText('Reject KYC Document')).toBeInTheDocument()
      const confirmRejectBtn = screen.getByRole('button', { name: /Confirm Rejection/i })
      expect(confirmRejectBtn).toBeDisabled()

      const reasonInput = screen.getByLabelText(/Mandatory Rejection Justification/i)
      await user.type(reasonInput, 'Blur')
      expect(confirmRejectBtn).toBeDisabled()

      await user.type(reasonInput, 'ry image, corner cut off')
      expect(confirmRejectBtn).toBeEnabled()

      await user.click(confirmRejectBtn)

      // Verify document marked as REJECTED in drawer with reason displayed
      await waitFor(() => {
        expect(screen.getByText(/Blurry image, corner cut off/i)).toBeInTheDocument()
      })
    })

    it('supports batch review staging and submission via POST /api/v1/admin/driver-onboarding/:id/submit', async () => {
      const user = userEvent.setup()
      renderApp('/driver-onboarding')

      expect(await screen.findByText('Ramesh Pillai')).toBeInTheDocument()

      const row = screen.getByText('DRV-ONB-101').closest('[data-testid^="applicant-card"]') as HTMLElement
      const reviewBtn = within(row).getByRole('button', { name: /(?:Review|View) KYC/i })
      await user.click(reviewBtn)

      expect(await screen.findByText('Document Inspection Checklist (7 Items)')).toBeInTheDocument()

      // Payout Bank Account Details section is visible
      expect(screen.getByText('Payout Bank Account & Passbook')).toBeInTheDocument()
      expect(screen.getByText('Passbook')).toBeInTheDocument()

      // Approve passbook in draft
      const markVerifiedLabels = screen.getAllByText(/Mark as Verified/i)
      expect(markVerifiedLabels.length).toBeGreaterThan(0)
      await user.click(markVerifiedLabels[markVerifiedLabels.length - 1])

      const drawer = screen.getByRole('dialog', { name: /KYC review for Ramesh Pillai/ })
      await user.click(within(drawer).getByRole('button', { name: 'Close' }))
      const confirmation = screen.getByRole('dialog', { name: 'Discard unsaved decisions?' })
      await user.click(within(confirmation).getByRole('button', { name: 'Keep reviewing' }))
      expect(within(drawer).getByText('1 unsaved decision')).toBeInTheDocument()

      // Save review button is enabled
      const submitBtn = await screen.findByRole('button', { name: /Save review/i })
      expect(submitBtn).toBeEnabled()

      // Click Save review
      await user.click(submitBtn)

      // Verified state reset: button becomes disabled
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Save review/i })).toBeDisabled()
      })
    })

    it('renders DriverProfile safely without throwing when driver.fullName is undefined', () => {
      const mockDriverWithoutFullName = {
        id: 'drv_test_no_name',
        driverCode: 'DRV-999',
        fullName: undefined as unknown as string,
        phone: '+91 9876543210',
        status: 'ACTIVE' as const,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }

      render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <DriverProfile
            driver={mockDriverWithoutFullName}
          />
        </QueryClientProvider>
      )

      expect(screen.getAllByText('DRV-999').length).toBeGreaterThan(0)
      expect(screen.getByText('DR')).toBeInTheDocument()
    })

    it('displays driver profileImageUrl in both the onboarding list card and the KYC drawer header', async () => {
      const user = userEvent.setup()
      renderApp('/driver-onboarding')

      // Wait for drivers list to load
      expect(await screen.findByText('Ramesh Pillai')).toBeInTheDocument()

      // Verify avatar image in onboarding list card
      const applicantCard = screen.getByText('DRV-ONB-101').closest('[data-testid^="applicant-card"]') as HTMLElement
      const listAvatarImg = within(applicantCard).getByRole('img', { name: /Ramesh Pillai/i })
      expect(listAvatarImg).toBeInTheDocument()
      expect(listAvatarImg).toHaveAttribute('src', expect.stringContaining('images.unsplash.com'))

      // Open KYC drawer
      const reviewBtn = within(applicantCard).getByRole('button', { name: /(?:Review|View) KYC/i })
      await user.click(reviewBtn)

      // Verify avatar image in KYC Drawer header
      expect(await screen.findByText('Document Inspection Checklist (7 Items)')).toBeInTheDocument()
      const drawerHeaderAvatarImg = screen.getAllByRole('img', { name: /Ramesh Pillai/i })
      expect(drawerHeaderAvatarImg.length).toBeGreaterThanOrEqual(2)
      expect(drawerHeaderAvatarImg[drawerHeaderAvatarImg.length - 1]).toHaveAttribute(
        'src',
        expect.stringContaining('images.unsplash.com')
      )
    })

    it('displays Re-uploaded badge and previous rejection reason when document is RE_UPLOADED', async () => {
      const user = userEvent.setup()
      server.use(
        http.get(DRIVER_ENDPOINTS.ONBOARDING, () => {
          return HttpResponse.json({
            success: true,
            statusCode: 200,
            message: 'Drivers directory retrieved successfully.',
            data: {
              drivers: [
                {
                  id: 'onb-drv-reup',
                  driverCode: 'DRV-ONB-999',
                  fullName: 'Suresh Kumar',
                  phone: '9847998877',
                  email: 'suresh.kumar@gmail.com',
                  status: 'PENDING_REVIEW',
                  district: 'Ernakulam',
                  pincode: '682030',
                  locality: 'Kaloor',
                  vehicleType: 'SEDAN',
                  vehicleNumber: 'KL-07-EF-1234',
                  vehicleModel: 'Maruti Dzire',
                  rating: 4.8,
                  totalTrips: 0,
                  walletBalance: 0,
                  bankAccountNumber: '123456789012',
                  bankIfscCode: 'SBIN0001234',
                  bankAccountName: 'Suresh Kumar',
                  isBankVerified: true,
                  documents: [
                    {
                      id: 'doc-pcc-reup',
                      documentType: 'PCC',
                      side: 'SINGLE',
                      status: 'RE_UPLOADED',
                      originalFileName: 'new_pcc_scan.pdf',
                      contentType: 'application/pdf',
                      sizeBytes: 250000,
                      submittedAt: '2026-10-25T10:00:00.000Z',
                      reviewedAt: null,
                      rejectionReason: 'Previous certificate was older than 6 months',
                      viewUrl: 'https://storage.example.com/pcc.pdf',
                    },
                    {
                      id: 'doc-pan',
                      documentType: 'PAN',
                      side: 'SINGLE',
                      status: 'APPROVED',
                      originalFileName: 'pan.jpg',
                      contentType: 'image/jpeg',
                      sizeBytes: 150000,
                      submittedAt: '2026-10-25T10:00:00.000Z',
                      reviewedAt: '2026-10-25T11:00:00.000Z',
                      rejectionReason: null,
                      viewUrl: 'https://storage.example.com/pan.jpg',
                    },
                  ],
                  createdAt: '2026-10-25T10:00:00.000Z',
                  updatedAt: '2026-10-25T12:00:00.000Z',
                },
              ],
              pagination: {
                page: 1,
                limit: 10,
                total: 1,
                totalPages: 1,
                hasNextPage: false,
                hasPrevPage: false,
              },
              summary: {
                pending_verification: 1,
                on_boardings: 1,
                're-uploads': 1,
              },
            },
          })
        }),
        http.get(DRIVER_ENDPOINTS.DOCUMENTS(':id'), () => {
          return HttpResponse.json({
            success: true,
            statusCode: 200,
            data: {
              driver: {
                id: 'onb-drv-reup',
                driverCode: 'DRV-ONB-999',
                fullName: 'Suresh Kumar',
                phone: '9847998877',
                email: 'suresh.kumar@gmail.com',
                status: 'PENDING_REVIEW',
              },
              documents: [
                {
                  id: 'doc-pcc-reup',
                  documentType: 'PCC',
                  side: 'SINGLE',
                  status: 'RE_UPLOADED',
                  originalFileName: 'new_pcc_scan.pdf',
                  contentType: 'application/pdf',
                  sizeBytes: 250000,
                  submittedAt: '2026-10-25T10:00:00.000Z',
                  reviewedAt: null,
                  rejectionReason: 'Previous certificate was older than 6 months',
                  viewUrl: 'https://storage.example.com/pcc.pdf',
                },
              ],
              bankAccount: {
                accountHolderName: 'Suresh Kumar',
                accountNumber: '123456789012',
                ifscCode: 'SBIN0001234',
                bankName: 'State Bank of India',
                verificationStatus: 'APPROVED',
              },
              bankDocument: {
                id: 'doc-bank-reup',
                documentType: 'PASSBOOK',
                side: 'SINGLE',
                status: 'APPROVED',
                originalFileName: 'passbook.jpg',
                contentType: 'image/jpeg',
                viewUrl: 'https://storage.example.com/passbook.jpg',
              },
              compliance: {
                approvedCount: 1,
                totalRequired: 7,
                allApproved: false,
              },
            },
          })
        })
      )

      renderApp('/driver-onboarding')

      // Card list shows Re-uploaded indicator
      expect(await screen.findByText('Suresh Kumar')).toBeInTheDocument()
      expect(screen.getByText('Review re-uploaded documents')).toBeInTheDocument()

      // Open KYC inspection drawer
      const row = screen.getByText('DRV-ONB-999').closest('[data-testid^="applicant-card"]') as HTMLElement
      const reviewBtn = within(row).getByRole('button', { name: /(?:Review|View) KYC/i })
      await user.click(reviewBtn)

      // PCC slot shows Re-uploaded badge and previous rejection reason banner
      expect(await screen.findByText('Document Inspection Checklist (7 Items)')).toBeInTheDocument()
      expect(screen.getByText('Previous Rejection Reason:')).toBeInTheDocument()
      expect(screen.getByText('Previous certificate was older than 6 months')).toBeInTheDocument()
      expect(screen.getByText(/Driver submitted a new replacement document/i)).toBeInTheDocument()
    })

    it('displays "Document not uploaded yet" without approve or reject actions for documents pending upload', async () => {
      const user = userEvent.setup()
      server.use(
        http.get(DRIVER_ENDPOINTS.ONBOARDING, () => {
          return HttpResponse.json({
            success: true,
            statusCode: 200,
            message: 'Drivers directory retrieved successfully.',
            data: {
              drivers: [
                {
                  id: 'onb-drv-unuploaded',
                  driverCode: 'DRV-ONB-777',
                  fullName: 'Arjun Nair',
                  phone: '9847112233',
                  email: 'arjun.nair@gmail.com',
                  status: 'PENDING_REVIEW',
                  district: 'Ernakulam',
                  pincode: '682030',
                  locality: 'Palarivattom',
                  vehicleType: 'SEDAN',
                  vehicleNumber: 'KL-07-AB-5566',
                  rating: 5.0,
                  totalTrips: 0,
                  walletBalance: 0,
                  documents: [
                    {
                      id: 'doc-pcc-missing',
                      documentType: 'PCC',
                      side: 'SINGLE',
                      status: 'PENDING_UPLOAD',
                      viewUrl: null,
                      submittedAt: null,
                    },
                    {
                      id: 'doc-pan-missing',
                      documentType: 'PAN',
                      side: 'SINGLE',
                      status: 'PENDING_UPLOAD',
                      viewUrl: null,
                      submittedAt: null,
                    },
                    {
                      id: 'doc-aadhaar-front-missing',
                      documentType: 'AADHAAR',
                      side: 'FRONT',
                      status: 'PENDING_UPLOAD',
                      viewUrl: null,
                      submittedAt: null,
                    },
                  ],
                },
              ],
              meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
              counts: { pendingVerification: 1, newOnboardings: 0, reUploadPending: 0 },
            },
          })
        }),
        http.get('/api/v1/staff/driver-onboarding/:driverId/documents', () => {
          return HttpResponse.json({
            status: 'success',
            data: {
              driver: {
                id: 'onb-drv-unuploaded',
                driverCode: 'DRV-ONB-777',
                fullName: 'Arjun Nair',
                status: 'PENDING_REVIEW',
              },
              bankAccount: null,
              bankDocument: null,
              documents: [
                {
                  id: 'doc-pcc-missing',
                  documentType: 'PCC',
                  side: 'SINGLE',
                  status: 'PENDING_UPLOAD',
                  viewUrl: null,
                  submittedAt: null,
                },
                {
                  id: 'doc-pan-missing',
                  documentType: 'PAN',
                  side: 'SINGLE',
                  status: 'PENDING_UPLOAD',
                  viewUrl: null,
                  submittedAt: null,
                },
                {
                  id: 'doc-aadhaar-front-missing',
                  documentType: 'AADHAAR',
                  side: 'FRONT',
                  status: 'PENDING_UPLOAD',
                  viewUrl: null,
                  submittedAt: null,
                },
              ],
              compliance: {
                approvedCount: 0,
                totalRequired: 7,
                allApproved: false,
              },
            },
          })
        })
      )

      renderApp('/driver-onboarding')

      expect(await screen.findByText('Arjun Nair')).toBeInTheDocument()

      const row = screen.getByText('DRV-ONB-777').closest('[data-testid^="applicant-card"]') as HTMLElement
      const reviewBtn = within(row).getByRole('button', { name: /(?:Review|View) KYC/i })
      await user.click(reviewBtn)

      expect(await screen.findByText('Document Inspection Checklist (7 Items)')).toBeInTheDocument()

      // Should display "Document not uploaded yet" for unuploaded documents
      const notUploadedNotices = screen.getAllByText('Document not uploaded yet')
      expect(notUploadedNotices.length).toBeGreaterThanOrEqual(3)

      // No "Mark as Verified" or "Reject with Reason" options should be rendered when docs are not uploaded
      expect(screen.queryByText('Mark as Verified')).not.toBeInTheDocument()
      expect(screen.queryByText('Reject with Reason')).not.toBeInTheDocument()
    })
  })
})

