import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase } from '@/Test/Handlers'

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

  it('1. navigates to Driver Concerns Desk and displays summary cards and pending concerns', async () => {
    const { user } = renderApp('/trips/live')

    // Expect Live Tracking Desk heading
    expect(await screen.findByRole('heading', { level: 1, name: /Concern Handling Desk/i })).toBeInTheDocument()

    // Switch to Driver Concerns Desk
    const concernsTab = screen.getByRole('tab', { name: /Driver Concerns/i })
    expect(concernsTab).toBeInTheDocument()
    await user.click(concernsTab)

    // Summary cards should be visible
    expect(await screen.findByText('Urgent Emergencies')).toBeInTheDocument()
    expect(screen.getByText('Leave & Schedule Requests')).toBeInTheDocument()
    expect(screen.getByText('Resolved & Closed')).toBeInTheDocument()

    // Verify presence of pending emergency and scheduled trip concerns
    expect(screen.getByText('TRP-20261022-0042')).toBeInTheDocument()
    expect(screen.getByText('TRP-20261024-0089')).toBeInTheDocument()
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

    // Click Approve Leave button
    const approveBtn = within(scheduledCard).getByRole('button', { name: /Approve Leave/i })
    await user.click(approveBtn)

    // Once approved, open filter drawer and switch to Approved status
    await user.click(screen.getByRole('button', { name: /Filters/i }))
    const approvedTab = await screen.findByRole('button', { name: /^Approved/i })
    await user.click(approvedTab)
    await user.click(screen.getByRole('button', { name: /Apply Filters/i }))

    await waitFor(() => {
      expect(screen.getByText('TRP-20261024-0089')).toBeInTheDocument()
      expect(screen.getByTestId('concern-card-concern-pt-001')).toBeInTheDocument()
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
    expect(await screen.findByText('Urgent Emergencies')).toBeInTheDocument()
    expect(screen.getByText('Leave & Schedule Requests')).toBeInTheDocument()
  })
})
