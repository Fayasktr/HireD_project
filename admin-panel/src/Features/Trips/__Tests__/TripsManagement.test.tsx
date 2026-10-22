import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'

function renderApp(initialPath = '/trips') {
  const testQueryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: 5 * 60 * 1000,
        gcTime: 10 * 60 * 1000,
      },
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

describe('Trips Management Suite (Operational Dispatches & Direct Intake)', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
    useAuthStore.getState().setSession({
      accessToken: 'valid_ops_token',
      expiresIn: 900,
      admin: {
        id: 'adm_ops_001',
        email: 'ops@hired.com',
        name: 'Operations Dispatcher',
        role: 'admin',
        isSuperAdmin: false,
      },
    })
  })

  it('renders Trips Management dashboard with KPI metrics and trips list (/trips)', async () => {
    renderApp('/trips')

    expect(await screen.findByRole('heading', { name: /Trips Management/i })).toBeInTheDocument()

    // KPI Summary Metrics
    expect(screen.getByText(/Total Active Trips/i)).toBeInTheDocument()
    expect(screen.getByText(/Unassigned Queue/i)).toBeInTheDocument()
    expect(screen.getByText(/En Route \(In Transit\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Completed Today/i)).toBeInTheDocument()

    // Reference Trips items
    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()
    expect(screen.getByText('Malabar Seafood Exporters')).toBeInTheDocument()
    expect(screen.getByText('TRP-1002')).toBeInTheDocument()
    expect(screen.getByText('Priya Handlooms & Spices')).toBeInTheDocument()
  })

  it('filters trips by search input and status tabs', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()

    // Search by client name
    const searchInput = screen.getByPlaceholderText(/Search code, client, phone, location/i)
    await user.type(searchInput, 'Malabar')

    await waitFor(() => {
      expect(screen.getByText('Malabar Seafood Exporters')).toBeInTheDocument()
      expect(screen.queryByText('Priya Handlooms & Spices')).not.toBeInTheDocument()
    })

    // Clear search
    await user.clear(searchInput)

    // Filter by Unassigned tab
    const unassignedTab = screen.getByRole('button', { name: /^Unassigned$/i })
    await user.click(unassignedTab)

    await waitFor(() => {
      expect(screen.getByText('Priya Handlooms & Spices')).toBeInTheDocument()
      expect(screen.queryByText('Malabar Seafood Exporters')).not.toBeInTheDocument()
    })
  })

  it('opens Trip details drawer and inspects OTP, route coordinates, and commercials', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()

    // Find card for TRP-1001 and click View Details
    const card = screen.getByText('TRP-1001').closest('[data-testid^="trip-card"]') as HTMLElement
    const detailsBtn = within(card).getByRole('button', { name: /View Details/i })
    await user.click(detailsBtn)

    // Drawer opens
    expect(await screen.findByText('Customer Delivery OTP')).toBeInTheDocument()
    expect(screen.getByText('492817')).toBeInTheDocument()
    expect(screen.getAllByText('Willingdon Island Wharf 4, Kochi Port, Kochi').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Sunil Kulkarni/i).length).toBeGreaterThan(0)

    // Close drawer
    const closeBtn = screen.getByTitle('Close Drawer')
    await user.click(closeBtn)
    await waitFor(() => {
      expect(screen.queryByText('Customer Delivery OTP')).not.toBeInTheDocument()
    })
  })

  it('creates a new trip with free-form client text inputs and map location picker', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()

    // Click "Create Trip" button
    const createTripBtn = screen.getByRole('button', { name: /Create Trip/i })
    await user.click(createTripBtn)

    // Modal opens
    expect(await screen.findByRole('heading', { name: /Create New Trip Dispatch/i })).toBeInTheDocument()

    // 1. Free-form text fields (NOT a dropdown)
    const clientInput = screen.getByLabelText(/Client \/ Company Name/i)
    await user.type(clientInput, 'Kochi Direct Freight Co.')

    const phoneInput = screen.getByLabelText(/Contact Phone Number/i)
    await user.type(phoneInput, '9847999888')

    const contactNameInput = screen.getByLabelText(/Contact Person Name/i)
    await user.type(contactNameInput, 'Anand Varma')

    // 2. Map Location Picker is rendered
    expect(screen.getByTestId('leaflet-map-container')).toBeInTheDocument()

    // 3. Set fare
    const fareInput = screen.getByLabelText(/Agreed Fare \(₹ INR\)/i)
    await user.clear(fareInput)
    await user.type(fareInput, '3200')

    // Submit Trip
    const submitBtn = screen.getByRole('button', { name: /Create Trip & Dispatch/i })
    await user.click(submitBtn)

    // Verify modal closes and new trip appears in the list
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Create New Trip Dispatch/i })).not.toBeInTheDocument()
    })

    expect(await screen.findByText('Kochi Direct Freight Co.')).toBeInTheDocument()
  })

  it('enters location into search area and verifies coordinates update and map displays', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()

    // Open Create Trip Modal
    const createTripBtn = screen.getByRole('button', { name: /Create Trip/i })
    await user.click(createTripBtn)

    expect(await screen.findByRole('heading', { name: /Create New Trip Dispatch/i })).toBeInTheDocument()

    // Pickup Location Search Area
    const pickupSearchInput = screen.getByLabelText(/Pickup Address & Location Search/i)
    await user.clear(pickupSearchInput)
    await user.type(pickupSearchInput, 'Lulu Mall Edappally')

    // Find and click the Pickup Search button
    const pickupSearchBtn = screen.getAllByRole('button', { name: /^Search$/i })[0]
    await user.click(pickupSearchBtn)

    // Verify feedback message appears with coordinates and map container is visible
    expect(await screen.findByText(/Draggable pin on map/i)).toBeInTheDocument()
    expect(screen.getByTestId('leaflet-map-container')).toBeInTheDocument()

    // Verify "Show on Map" button can be clicked
    const showOnMapBtns = screen.getAllByRole('button', { name: /Show on Map/i })
    expect(showOnMapBtns.length).toBeGreaterThan(0)
    await user.click(showOnMapBtns[0])

    // Verify interactive map toolbar is present
    expect(screen.getByText('Interactive Route Map')).toBeInTheDocument()
  })

  it('assigns an active driver to an unassigned trip', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    expect(await screen.findByText('TRP-1002')).toBeInTheDocument()

    // TRP-1002 is unassigned; click Assign Driver
    const card = screen.getByText('TRP-1002').closest('[data-testid^="trip-card"]') as HTMLElement
    const assignBtn = within(card).getByRole('button', { name: /Assign Driver/i })
    await user.click(assignBtn)

    // Modal opens
    expect(await screen.findByRole('heading', { name: /Assign Driver to Trip TRP-1002/i })).toBeInTheDocument()

    // Select driver
    const driverSelect = screen.getByRole('combobox')
    await waitFor(() => {
      expect(within(driverSelect).getByText(/Sunil Kulkarni/i)).toBeInTheDocument()
    })
    await user.selectOptions(driverSelect, 'drv-101')

    const confirmBtn = screen.getByRole('button', { name: /Confirm Assignment/i })
    await user.click(confirmBtn)

    // Modal closes and card status updates
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Assign Driver to Trip TRP-1002/i })).not.toBeInTheDocument()
    })

    await waitFor(() => {
      const updatedCard = screen.getByText('TRP-1002').closest('[data-testid^="trip-card"]') as HTMLElement
      expect(within(updatedCard).getByText('Sunil Kulkarni')).toBeInTheDocument()
    })
  })
})
