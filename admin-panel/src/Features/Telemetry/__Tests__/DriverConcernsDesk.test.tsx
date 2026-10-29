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
import type { DriverConcernItem } from '@/Features/Telemetry/Types'

function renderApp(initialPath = '/trips/live') {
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
    user: userEvent.setup(),
    queryClient: testQueryClient,
    router: memoryRouter,
  }
}

describe('Driver Concerns Desk on Live Tracking Page (Emergency & Scheduled Trip Concerns)', () => {
  beforeEach(() => {
    resetTestDatabase()
    useAuthStore.getState().clearSession()

    // Sign in active dispatcher admin
    useAuthStore.getState().setSession({
      accessToken: 'valid_dispatcher_token',
      expiresIn: 900,
      admin: {
        id: 'adm_dispatcher_01',
        email: 'dispatch@hired.com',
        name: 'Chief Dispatcher',
        isSuperAdmin: false,
        role: 'DISPATCHER',
      },
    })
  })

  it('1. navigates to Driver Concerns Desk and displays summary cards and all concerns across all statuses initially', async () => {
    const { user } = renderApp('/trips/live')

    // Expect Live Tracking Desk heading
    expect(await screen.findByRole('heading', { level: 1, name: /Concern Handling Desk/i })).toBeInTheDocument()

    // Switch to Driver Concerns Desk
    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    expect(concernsTab).toBeInTheDocument()
    await user.click(concernsTab)

    // Summary cards should be visible
    expect(await screen.findByText('Leave Requests')).toBeInTheDocument()
    expect(screen.getByText('Resolved')).toBeInTheDocument()
    expect(screen.getAllByText('Pending Review').length).toBeGreaterThan(0)

    // Verify NO default active filter badge is applied (status should not default to Pending Review)
    expect(screen.queryByText('ACTIVE FILTERS:')).not.toBeInTheDocument()
    expect(screen.queryByText(/Status: Pending Review/i)).not.toBeInTheDocument()

    // Verify presence of all concerns across all statuses (pending, approved, rejected)
    expect(screen.getByText('TRP-20261022-0042')).toBeInTheDocument() // PENDING emergency
    expect(screen.getByText('TRP-20261024-0089')).toBeInTheDocument() // PENDING leave
    expect(screen.getByText('TRP-20261021-0012')).toBeInTheDocument() // APPROVED leave
    expect(screen.getByText('TRP-20261020-0062')).toBeInTheDocument() // REJECTED leave
  })

  it('2. renders emergency concerns with driver contact details and one-click call link', async () => {
    const { user } = renderApp('/trips/live')

    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    await user.click(concernsTab)

    // Verify Emergency Concern badges exist
    const emergencyBadges = await screen.findAllByText(/Emergency Incident \(Active Trip\)/i)
    expect(emergencyBadges.length).toBeGreaterThan(0)

    // Verify driver contact info
    expect(screen.getByText(/Suresh Kumar/i)).toBeInTheDocument()
    expect(screen.getByText(/KL-07-CD-5678/i)).toBeInTheDocument()

    // Click-to-call link for driver phone
    const callLink = screen.getByRole('link', { name: /Call Driver \(\+919847012345\)/i })
    expect(callLink).toBeInTheDocument()
    expect(callLink).toHaveAttribute('href', 'tel:+919847012345')

    // GPS location
    expect(screen.getByText(/GPS: 10.0152, 76.3124/i)).toBeInTheDocument()
  })

  it('3. renders scheduled trip (pre-trip / leave) concerns with scheduled window and driver details', async () => {
    const { user } = renderApp('/trips/live')

    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    await user.click(concernsTab)

    // Verify Scheduled Trip concern badge exists
    const preTripBadges = await screen.findAllByText(/Scheduled Trip Concern \(Pre-Trip \/ Leave\)/i)
    expect(preTripBadges.length).toBeGreaterThan(0)

    // Verify scheduled trip driver and route
    expect(screen.getByText(/Rajesh Varma/i)).toBeInTheDocument()
    expect(screen.getByText(/KL-07-CB-1234/i)).toBeInTheDocument()

    const rajeshCallLink = screen.getByRole('link', { name: /Call Driver \(\+919846123456\)/i })
    expect(rajeshCallLink).toBeInTheDocument()
    expect(rajeshCallLink).toHaveAttribute('href', 'tel:+919846123456')

    // Description text
    expect(screen.getByText(/Personal family emergency scheduled on 24th October/i)).toBeInTheDocument()
  })

  it('4. filters concerns by category tabs (Emergency vs Scheduled Trip)', async () => {
    const { user } = renderApp('/trips/live')

    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    await user.click(concernsTab)

    expect(await screen.findByText('TRP-20261022-0042')).toBeInTheDocument()

    // Open filter drawer
    const filtersBtn = screen.getByRole('button', { name: /Filters/i })
    await user.click(filtersBtn)

    // Filter to Emergency Incidents only inside drawer
    const emergencyFilterBtn = screen.getByRole('button', { name: /Emergency Incidents/i })
    await user.click(emergencyFilterBtn)

    // Apply filters
    const applyBtn = screen.getByRole('button', { name: /Apply Filters/i })
    await user.click(applyBtn)

    await waitFor(() => {
      expect(screen.getByText('TRP-20261022-0042')).toBeInTheDocument()
      expect(screen.queryByText('TRP-20261024-0089')).not.toBeInTheDocument()
    })

    // Open filters drawer again to switch to Scheduled Trip
    await user.click(screen.getByRole('button', { name: /Filters/i }))

    // Filter to Scheduled Trip / Leave only
    const scheduledFilterBtn = screen.getByRole('button', { name: /Scheduled Trip \/ Leave/i })
    await user.click(scheduledFilterBtn)

    // Apply filters
    await user.click(screen.getByRole('button', { name: /Apply Filters/i }))

    await waitFor(() => {
      expect(screen.queryByText('TRP-20261022-0042')).not.toBeInTheDocument()
      expect(screen.getByText('TRP-20261024-0089')).toBeInTheDocument()
    })
  })

  it('5. approves a scheduled trip leave concern with positive confirmation', async () => {
    const { user } = renderApp('/trips/live')

    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    await user.click(concernsTab)

    // Locate card for scheduled trip TRP-20261024-0089
    const scheduledCard = await screen.findByTestId('concern-card-concern-pt-001')
    expect(scheduledCard).toBeInTheDocument()

    // Click Approve Leave button -> opens confirmation modal
    const approveBtn = within(scheduledCard).getByRole('button', { name: /Approve Leave/i })
    await user.click(approveBtn)

    // Modal appears
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/Approve Driver Leave \/ Pre-Trip Concern/i)).toBeInTheDocument()
    const confirmApproveBtn = screen.getByRole('button', { name: /Approve Leave & Proceed to Reassign/i })
    await user.click(confirmApproveBtn)

    // Once approved, it immediately transitions directly to the Reassign Driver modal
    expect(await screen.findByText(/Reassign Trip Driver/i)).toBeInTheDocument()

    // Dismiss the reassignment modal to return to the desk
    const cancelBtn = screen.getByRole('button', { name: /Cancel/i })
    await user.click(cancelBtn)

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    // Open filter drawer and switch to Approved status
    await user.click(screen.getByRole('button', { name: /Filters/i }))
    const approvedTab = await screen.findByRole('button', { name: /^Approved/i })
    await user.click(approvedTab)
    await user.click(screen.getByRole('button', { name: /Apply Filters/i }))

    await waitFor(() => {
      expect(screen.getByText('TRP-20261024-0089')).toBeInTheDocument()
      const approvedCard = screen.getByTestId('concern-card-concern-pt-001')
      expect(approvedCard).toBeInTheDocument()
      // "Reassign a Driver" button is visible inside the approved concern card
      expect(within(approvedCard).getByRole('button', { name: /Reassign a Driver/i })).toBeInTheDocument()
    })
  })

  it('6. rejects a concern requiring mandatory rejection reason', async () => {
    const { user } = renderApp('/trips/live')

    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    await user.click(concernsTab)

    // Locate emergency card for TRP-20261022-0042
    const emergencyCard = await screen.findByTestId('concern-card-concern-em-001')
    expect(emergencyCard).toBeInTheDocument()

    // Click Reject button
    const rejectBtn = within(emergencyCard).getByRole('button', { name: /Reject/i })
    await user.click(rejectBtn)

    // Rejection modal should open
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByLabelText(/Rejection Reason \/ Operational Justification/i)).toBeInTheDocument()

    // Submitting without entering reason should be disabled
    const submitBtn = screen.getByRole('button', { name: /Confirm Rejection/i })
    expect(submitBtn).toBeDisabled()

    // Enter rejection justification
    const textarea = screen.getByLabelText(/Rejection Reason \/ Operational Justification/i)
    await user.type(textarea, 'Roadside mobile mechanic dispatched and flat tire replaced. Trip resumed.')

    expect(submitBtn).toBeEnabled()
    await user.click(submitBtn)

    // Modal closes. Switch to Rejected tab via filter drawer
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /Filters/i }))
    const rejectedTab = screen.getByRole('button', { name: /^Rejected/i })
    await user.click(rejectedTab)
    await user.click(screen.getByRole('button', { name: /Apply Filters/i }))

    await waitFor(() => {
      expect(screen.getByText('TRP-20261022-0042')).toBeInTheDocument()
      expect(screen.getByText(/Roadside mobile mechanic dispatched/i)).toBeInTheDocument()
    })
  })

  it('7. switches to Concerns Desk directly from the Distress Concerns metric card on the active fleet tab', async () => {
    const { user } = renderApp('/trips/live')

    // Find the Emergencies metric card
    const distressCard = await screen.findByRole('button', { name: /Emergencies/i })
    expect(distressCard).toBeInTheDocument()
    await user.click(distressCard)

    // Should automatically switch to Driver Concerns Desk view
    expect(await screen.findByText('Leave Requests')).toBeInTheDocument()
    expect(screen.getAllByText('Pending Review').length).toBeGreaterThan(0)
  })

  it('8. filters concerns using the search query and resets pagination', async () => {
    const { user } = renderApp('/trips/live')

    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    await user.click(concernsTab)

    expect(await screen.findByText('TRP-20261022-0042')).toBeInTheDocument()
    expect(screen.getByText('TRP-20261024-0089')).toBeInTheDocument()

    // Type into the search input
    const searchInput = screen.getByPlaceholderText(/Search trip, driver, vehicle/i)
    await user.type(searchInput, 'Suresh')

    // Only Suresh's trip concern should remain visible
    await waitFor(() => {
      expect(screen.getByText('TRP-20261022-0042')).toBeInTheDocument()
      expect(screen.queryByText('TRP-20261024-0089')).not.toBeInTheDocument()
    }, { timeout: 5000 })

    // Clear search using the inline clear button
    const clearBtn = screen.getByRole('button', { name: /Clear input/i })
    await user.click(clearBtn)

    await waitFor(() => {
      expect(screen.getByText('TRP-20261022-0042')).toBeInTheDocument()
      expect(screen.getByText('TRP-20261024-0089')).toBeInTheDocument()
    }, { timeout: 5000 })
  })

  it('9. displays friendly empty state when search produces no matching concerns with Clear Search action', async () => {
    const { user } = renderApp('/trips/live')

    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    await user.click(concernsTab)

    expect(await screen.findByText('TRP-20261022-0042')).toBeInTheDocument()

    // Type a nonexistent search query
    const searchInput = screen.getByPlaceholderText(/Search trip, driver, vehicle/i)
    await user.type(searchInput, 'NonExistentHaul999XYZ')

    await waitFor(() => {
      expect(screen.getByText(/No Driver Concerns Found/i)).toBeInTheDocument()
      expect(screen.getByText(/No concerns matched your search/i)).toBeInTheDocument()
    })

    // Click the "Clear Search" button in empty state
    const clearSearchBtn = screen.getByRole('button', { name: /Clear Search/i })
    await user.click(clearSearchBtn)

    await waitFor(() => {
      expect(screen.getByText('TRP-20261022-0042')).toBeInTheDocument()
      expect(screen.getByText('TRP-20261024-0089')).toBeInTheDocument()
    })
  })

  it('10. renders pagination controls and navigates between pages when multi-page concerns exist', async () => {
    // Generate 15 mock concerns across 2 pages
    const mockConcerns: DriverConcernItem[] = Array.from({ length: 15 }, (_, i) => ({
      id: `concern-mock-${i + 1}`,
      tripId: `trip-mock-${i + 1}`,
      tripCode: `TRP-PAG-${String(i + 1).padStart(3, '0')}`,
      tripStatus: 'ONGOING' as const,
      companyName: `Client ${i + 1}`,
      type: 'EMERGENCY' as const,
      reason: 'VEHICLE_BREAKDOWN' as const,
      description: `Mock breakdown issue ${i + 1} reported by driver`,
      status: 'PENDING_REVIEW' as const,
      remark: null,
      raisedAt: new Date().toISOString(),
      driver: {
        id: `drv-${i + 1}`,
        driverCode: `DRV-${i + 1}`,
        fullName: `Driver Name ${i + 1}`,
        phone: '+919876543210',
        district: 'Ernakulam',
        vehicleType: 'van',
        vehicleNumber: `KL-07-ZZ-${1000 + i}`,
      },
      route: {
        pickupAddress: 'Depot A',
        dropAddress: 'Hub B',
        scheduledAt: new Date().toISOString(),
      },
    }))

    // Override the concerns endpoint with paginated mock data
    server.use(
      http.get('/api/v1/admin/trips/concerns', ({ request }) => {
        const url = new URL(request.url)
        const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
        const limit = Math.max(1, Number(url.searchParams.get('limit')) || 10)

        const total = mockConcerns.length
        const totalPages = Math.ceil(total / limit)
        const startIndex = (page - 1) * limit
        const paginated = mockConcerns.slice(startIndex, startIndex + limit)

        return HttpResponse.json({
          success: true,
          concerns: paginated,
          summary: {
            totalConcerns: total,
            pendingCount: total,
            emergencyCount: total,
            preTripCount: 0,
            approvedCount: 0,
            rejectedCount: 0,
          },
          pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1,
          },
        })
      })
    )

    const { user } = renderApp('/trips/live')

    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    await user.click(concernsTab)

    // First page should show item 1 through 10
    expect(await screen.findByText('TRP-PAG-001')).toBeInTheDocument()
    expect(screen.getByText('TRP-PAG-010')).toBeInTheDocument()
    expect(screen.queryByText('TRP-PAG-011')).not.toBeInTheDocument()

    // Pagination info should show "Showing Page 1 of 2 (15 total concerns)"
    expect(screen.getByText(/Showing Page/i)).toBeInTheDocument()
    expect(screen.getByText(/15 total concerns/i)).toBeInTheDocument()

    // Previous should be disabled on first page
    const prevBtn = screen.getByRole('button', { name: /Previous Page/i })
    expect(prevBtn).toBeDisabled()

    // Click Next Page button
    const nextBtn = screen.getByRole('button', { name: /Next Page/i })
    expect(nextBtn).toBeEnabled()
    await user.click(nextBtn)

    // Second page should now show item 11 through 15
    await waitFor(() => {
      expect(screen.getByText('TRP-PAG-011')).toBeInTheDocument()
      expect(screen.getByText('TRP-PAG-015')).toBeInTheDocument()
      expect(screen.queryByText('TRP-PAG-001')).not.toBeInTheDocument()
    })

    // Next button should now be disabled on page 2
    expect(screen.getByRole('button', { name: /Next Page/i })).toBeDisabled()

    // Click Previous to return to Page 1
    await user.click(screen.getByRole('button', { name: /Previous Page/i }))

    await waitFor(() => {
      expect(screen.getByText('TRP-PAG-001')).toBeInTheDocument()
      expect(screen.queryByText('TRP-PAG-011')).not.toBeInTheDocument()
    })
  }, 45000)

  it('11. accepts an emergency incident via confirmation modal and closes the trip', async () => {
    const { user } = renderApp('/trips/live')

    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    await user.click(concernsTab)

    // Locate emergency card for TRP-20261022-0042
    const emergencyCard = await screen.findByTestId('concern-card-concern-em-001')
    expect(emergencyCard).toBeInTheDocument()

    // Click Accept Incident button
    const acceptBtn = within(emergencyCard).getByRole('button', { name: /Accept Incident/i })
    await user.click(acceptBtn)

    // Confirmation modal should open
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/Accept Emergency Distress Incident/i)).toBeInTheDocument()
    expect(screen.getByText(/Trip Closure Notice/i)).toBeInTheDocument()

    // Confirm acceptance
    const confirmBtn = screen.getByRole('button', { name: /Confirm & Close Trip/i })
    await user.click(confirmBtn)

    // Modal closes
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  it('12. reassigns a driver from an approved leave request through ReassignDriverConcernModal', async () => {
    const { user } = renderApp('/trips/live')

    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    await user.click(concernsTab)

    // Open filter drawer and switch to Approved status
    await user.click(screen.getByRole('button', { name: /Filters/i }))
    const approvedTab = await screen.findByRole('button', { name: /^Approved/i })
    await user.click(approvedTab)
    await user.click(screen.getByRole('button', { name: /Apply Filters/i }))

    // Approved card TRP-20261021-0012 should be visible
    const approvedCard = await screen.findByTestId('concern-card-concern-pt-003')
    expect(approvedCard).toBeInTheDocument()

    // Find and click "Reassign a Driver" button
    const reassignBtn = within(approvedCard).getByRole('button', { name: /Reassign a Driver/i })
    await user.click(reassignBtn)

    // Reassignment modal opens
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/Reassign Trip Driver \(TRP-20261021-0012\)/i)).toBeInTheDocument()

    // Select available driver
    const driverRadios = await screen.findAllByRole('radio')
    expect(driverRadios.length).toBeGreaterThan(0)
    await user.click(driverRadios[0])

    // Submit reassignment
    const submitBtn = screen.getByRole('button', { name: /Confirm Reassignment/i })
    await user.click(submitBtn)

    // Modal closes
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })
})
