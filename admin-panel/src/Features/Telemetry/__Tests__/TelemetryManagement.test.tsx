import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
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
  }
}

describe('Live Fleet Telemetry & Tracking Desk (Epic 09)', () => {
  beforeEach(() => {
    resetTestDatabase()

    useAuthStore.setState({
      status: 'authenticated',
      admin: {
        id: 'adm-00000000-0000-0000-0000-000000000001',
        name: 'Operations Dispatcher',
        email: 'dispatcher@hired.com',
        isSuperAdmin: false,
        role: 'DISPATCHER',
      },
      accessToken: 'test-token',
    })
  })

  it('1. renders Live Fleet Telemetry desk with KPI summary metrics and en-route hauls table', async () => {
    renderApp('/trips/live')

    // Page Heading & Stream Indicator
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Concern Handling Desk/i,
      })
    ).toBeInTheDocument()

    // Tab Switcher options
    expect(screen.getByRole('tab', { name: /Delayed Trips/i })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Driver Concerns/i })).toBeInTheDocument()
    expect(screen.queryByText(/Real-time GPS Stream Active/i)).not.toBeInTheDocument()

    // KPI Cards - 3 cards in row: Minor Delays, Major Delays, Emergencies (Active Trips and On Time removed)
    expect(screen.queryByText(/^Active Trips$/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/^On Time$/i)).not.toBeInTheDocument()
    expect(screen.getByText(/^Minor Delays$/i)).toBeInTheDocument()
    expect(screen.getByText(/^Major Delays$/i)).toBeInTheDocument()
    expect(screen.getByText(/^Emergencies$/i)).toBeInTheDocument()

    // Extra pill tags removed
    expect(screen.queryByText('Live Fleet')).not.toBeInTheDocument()
    expect(screen.queryByText('On Track')).not.toBeInTheDocument()
    expect(screen.queryByText('Action Needed')).not.toBeInTheDocument()

    // Table Rows
    expect(await screen.findByText('TRP-20261022-0042')).toBeInTheDocument()
    expect(screen.getByText('TRP-20261022-0045')).toBeInTheDocument()
    expect(screen.getByText('TRP-20261022-0051')).toBeInTheDocument()

    // Verify sidebar active state: Concern Handling Desk is active, Trips Management is NOT active
    const concernLink = screen.getAllByRole('link', { name: /Concern Handling Desk/i })[0]
    const tripsLink = screen.getAllByRole('link', { name: /Trips Management/i })[0]
    expect(concernLink).toHaveClass('active')
    expect(tripsLink).not.toHaveClass('active')
    expect(screen.getByText('TRP-20261022-0056')).toBeInTheDocument()

    // Drivers & Clients
    expect(screen.getByText('Kochi Cold Storage Private Limited')).toBeInTheDocument()
    expect(screen.getByText('Suresh Kumar')).toBeInTheDocument()
    expect(screen.getByText('KL-07-CD-5678')).toBeInTheDocument()
  })

  it('2. filters live fleet by delay severity tabs (Critical Delay)', async () => {
    const { user } = renderApp('/trips/live')

    expect(await screen.findByText('TRP-20261022-0042')).toBeInTheDocument()

    // Open filter drawer
    const filtersBtn = screen.getByRole('button', { name: /Filters/i })
    await user.click(filtersBtn)

    // Click Critical Delay option inside drawer
    const criticalTab = screen.getByRole('button', { name: /^Critical Delay$/i })
    await user.click(criticalTab)

    // Apply filters
    const applyBtn = screen.getByRole('button', { name: /Apply Filters/i })
    await user.click(applyBtn)

    // Only critically delayed trip should be visible
    await waitFor(() => {
      expect(screen.getByText('TRP-20261022-0051')).toBeInTheDocument()
      expect(screen.queryByText('TRP-20261022-0045')).not.toBeInTheDocument()
      expect(screen.queryByText('TRP-20261022-0056')).not.toBeInTheDocument()
    })

    expect(screen.getByText(/Critical Delay \(\+60m\)/i)).toBeInTheDocument()
  })

  it('3. filters live fleet by vehicle category (van)', async () => {
    const { user } = renderApp('/trips/live')

    expect(await screen.findByText('TRP-20261022-0042')).toBeInTheDocument()

    // Open filter drawer
    const filtersBtn = screen.getByRole('button', { name: /Filters/i })
    await user.click(filtersBtn)

    // Filter by vehicle type dropdown inside drawer
    const select = screen.getByRole('combobox')
    await user.selectOptions(select, 'van')

    // Apply filters
    const applyBtn = screen.getByRole('button', { name: /Apply Filters/i })
    await user.click(applyBtn)

    // Should show Force Urbania Van (TRP-20261022-0045)
    await waitFor(() => {
      expect(screen.getByText('TRP-20261022-0045')).toBeInTheDocument()
      expect(screen.queryByText('TRP-20261022-0042')).not.toBeInTheDocument()
      expect(screen.queryByText('TRP-20261022-0051')).not.toBeInTheDocument()
    })
  })

  it('4. filters en-route hauls by search query', async () => {
    const { user } = renderApp('/trips/live')

    expect(await screen.findByText('TRP-20261022-0042')).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText(/Search trip code, driver, phone/i)
    await user.type(searchInput, 'Urbania')

    // Should match Force Urbania Van (TRP-20261022-0045) or driver Rajesh Varma
    await user.clear(searchInput)
    await user.type(searchInput, 'Rajesh Varma')

    await waitFor(() => {
      expect(screen.getByText('TRP-20261022-0045')).toBeInTheDocument()
      expect(screen.queryByText('TRP-20261022-0042')).not.toBeInTheDocument()
      expect(screen.queryByText('TRP-20261022-0051')).not.toBeInTheDocument()
    })
  })

  it('5. opens deep telemetry inspection slide-over drawer and inspects GPS cascade and emergency concern', async () => {
    const { user } = renderApp('/trips/live')

    expect(await screen.findByText('TRP-20261022-0042')).toBeInTheDocument()

    // Find the inspect button for the first trip
    const inspectButtons = screen.getAllByRole('button', { name: /Inspect/i })
    await user.click(inspectButtons[0])

    // Drawer should open with title
    const drawerTitle = await screen.findByRole('heading', {
      level: 2,
      name: /Live Telemetry: TRP-20261022-0042/i,
    })
    expect(drawerTitle).toBeInTheDocument()

    // Distress incident alert
    expect(screen.getByText(/Distress Incident Alert: FLAT_TIRE/i)).toBeInTheDocument()
    expect(
      screen.getByText(/Rear right tire punctured near Edappally toll plaza/i)
    ).toBeInTheDocument()

    // GPS Cascade Waypoints
    expect(screen.getByText(/Route Waypoints & GPS Coordinates Cascade/i)).toBeInTheDocument()
    expect(screen.getByText(/Last Reported GPS Telemetry/i)).toBeInTheDocument()
    expect(screen.getByText(/GPS: 10.015200, 76.312400/i)).toBeInTheDocument()
    expect(screen.getAllByText(/Warehouse 4, Port Road/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/Distribution Center 8, Industrial Estate/i).length).toBeGreaterThanOrEqual(1)

    // Driver Dossier
    expect(screen.getByText(/Assigned Driver & Vehicle Dossier/i)).toBeInTheDocument()
    expect(screen.getAllByText('KL-07-CD-5678').length).toBeGreaterThanOrEqual(1)

    // Close drawer
    const closeBtn = screen.getByRole('button', { name: /Close drawer/i })
    await user.click(closeBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { level: 2, name: /Live Telemetry: TRP-20261022-0042/i })).not.toBeInTheDocument()
    })
  })

  it('6. displays empty state when search produces no matching en-route trips', async () => {
    const { user } = renderApp('/trips/live')

    expect(await screen.findByText('TRP-20261022-0042')).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText(/Search trip code, driver, phone/i)
    await user.type(searchInput, 'NON_EXISTENT_TRIP_XYZ')

    expect(
      await screen.findByText(/No delayed trips found/i)
    ).toBeInTheDocument()
  })

  it('7. closes an active en-route trip without OTP from the inspection drawer', async () => {
    const { user } = renderApp('/trips/live')

    expect(await screen.findByText('TRP-20261022-0042')).toBeInTheDocument()

    // Inspect the first trip
    const inspectButtons = screen.getAllByRole('button', { name: /Inspect/i })
    await user.click(inspectButtons[0])

    // Drawer should open with "Close Trip without OTP" option
    const closeWithoutOtpBtn = await screen.findByRole('button', { name: /Close Trip without OTP/i })
    expect(closeWithoutOtpBtn).toBeInTheDocument()
    await user.click(closeWithoutOtpBtn)

    // Confirmation modal should open
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/Manual Operational Override Warning/i)).toBeInTheDocument()

    // Select or enter operational justification
    const textarea = screen.getByLabelText(/Operational Justification \/ Reason/i)
    await user.type(textarea, 'Consignee confirmed receipt via dispatch desk phone call. Battery drained on driver device.')

    const submitBtn = screen.getByRole('button', { name: /Confirm & Close Without OTP/i })
    expect(submitBtn).toBeEnabled()
    await user.click(submitBtn)

    // Drawer and modal should close upon successful completion
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })
})
