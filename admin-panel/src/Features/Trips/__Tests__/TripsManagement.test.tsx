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

  it('opens Trip details drawer and inspects route coordinates, driver assignment, and commercials (OTP hidden from Admin)', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()

    // Find card for TRP-1001 and click View Details
    const card = screen.getByText('TRP-1001').closest('[data-testid^="trip-card"]') as HTMLElement
    const detailsBtn = within(card).getByRole('button', { name: /View details for trip/i })
    await user.click(detailsBtn)

    // Drawer opens: OTP must NOT be visible to Admin (PRD 5.3 D-09 & Security Boundary)
    expect(await screen.findByText('Route & Geographic Coordinates')).toBeInTheDocument()
    expect(screen.queryByText('Customer Delivery OTP')).not.toBeInTheDocument()
    expect(screen.queryByText('492817')).not.toBeInTheDocument()
    expect(screen.getAllByText('Willingdon Island Wharf 4, Kochi Port, Kochi').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Sunil Kulkarni/i).length).toBeGreaterThan(0)

    // Close drawer
    const closeBtn = screen.getByTitle('Close Drawer')
    await user.click(closeBtn)
    await waitFor(() => {
      expect(screen.queryByText('Route & Geographic Coordinates')).not.toBeInTheDocument()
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

    // Confirm GSTIN / Billing reference input has been removed
    expect(screen.queryByLabelText(/Billing \/ GSTIN Reference/i)).not.toBeInTheDocument()

    // 2. Vehicle details (Vehicle Name, Number, Transmission)
    const vehicleNameInput = screen.getByLabelText(/Vehicle Name/i)
    await user.type(vehicleNameInput, 'Innova Crysta')

    const vehicleNumberInput = screen.getByLabelText(/Vehicle Number/i)
    await user.type(vehicleNumberInput, 'KL-07-CD-5678')

    const manualBtn = screen.getByRole('button', { name: /^Manual$/i })
    await user.click(manualBtn)

    // 2. Open Pickup Location Picker Modal (Matching B2B portal)
    const pickupInput = screen.getByLabelText(/Pickup Location/i)
    await user.click(pickupInput)

    expect(await screen.findByRole('heading', { name: /Select Pickup Location/i })).toBeInTheDocument()
    expect(screen.getByTestId('leaflet-map-container')).toBeInTheDocument()

    // Confirm location
    const confirmLocBtn = screen.getByRole('button', { name: /Confirm Location/i })
    await user.click(confirmLocBtn)

    // 4. Set fare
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
  }, 15000)

  it('opens B2B portal style LocationPickerModal, selects a suggestion, and confirms coordinates', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()

    // Open Create Trip Modal
    const createTripBtn = screen.getByRole('button', { name: /Create Trip/i })
    await user.click(createTripBtn)

    expect(await screen.findByRole('heading', { name: /Create New Trip Dispatch/i })).toBeInTheDocument()

    // Click Pickup Location input to open LocationPickerModal
    const pickupInput = screen.getByLabelText(/Pickup Location/i)
    await user.click(pickupInput)

    // LocationPickerModal is open
    expect(await screen.findByRole('heading', { name: /Select Pickup Location/i })).toBeInTheDocument()
    expect(screen.getByTestId('leaflet-map-container')).toBeInTheDocument()

    // Search query in modal search bar
    const modalSearchInput = screen.getByPlaceholderText(/Search street, landmark, area, or city/i)
    await user.clear(modalSearchInput)
    await user.type(modalSearchInput, 'Lulu')

    // Suggestion dropdown appears
    const suggestionBtn = await screen.findByText('Lulu International Shopping Mall')
    await user.click(suggestionBtn)

    // Confirm location
    const confirmBtn = screen.getByRole('button', { name: /Confirm Location/i })
    await user.click(confirmBtn)

    // Modal closes and address is populated in input
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Select Pickup Location/i })).not.toBeInTheDocument()
    })
    expect(pickupInput).toHaveValue('Lulu International Shopping Mall, Edappally, Kochi, Kerala 682024')
  }, 15000)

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

  it('reassigns an active driver to an assigned trip from the trips table', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()

    // TRP-1001 is already assigned to Rajesh Kumar; click Reassign Driver
    const card = screen.getByText('TRP-1001').closest('[data-testid^="trip-card"]') as HTMLElement
    const reassignBtn = within(card).getByRole('button', { name: /Reassign Driver/i })
    await user.click(reassignBtn)

    // Modal opens with Reassign heading
    expect(await screen.findByRole('heading', { name: /Reassign Driver to Trip TRP-1001/i })).toBeInTheDocument()

    // Select replacement driver
    const driverSelect = screen.getByRole('combobox')
    await waitFor(() => {
      expect(within(driverSelect).getByText(/Sunil Kulkarni/i)).toBeInTheDocument()
    })
    await user.selectOptions(driverSelect, 'drv-101')

    const confirmBtn = screen.getByRole('button', { name: /Confirm Reassignment/i })
    await user.click(confirmBtn)

    // Modal closes and driver name updates
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Reassign Driver to Trip TRP-1001/i })).not.toBeInTheDocument()
    })

    await waitFor(() => {
      const updatedCard = screen.getByText('TRP-1001').closest('[data-testid^="trip-card"]') as HTMLElement
      expect(within(updatedCard).getByText('Sunil Kulkarni')).toBeInTheDocument()
    })
  })

  it('requests /api/v1/admin/trips with limit=25 when status=ALL', async () => {
    let capturedUrl: string | null = null
    const { server } = await import('@/Test/Setup')
    const { http, HttpResponse } = await import('msw')

    server.use(
      http.get('/api/v1/admin/trips', ({ request }) => {
        capturedUrl = request.url
        return HttpResponse.json({
          status: 'success',
          data: {
            items: [],
            total: 0,
            page: 1,
            limit: 25,
            totalPages: 1,
          },
        })
      })
    )

    renderApp('/trips')

    await waitFor(() => {
      expect(capturedUrl).not.toBeNull()
      const url = new URL(capturedUrl!)
      expect(url.searchParams.get('status')).toBe('ALL')
      expect(url.searchParams.get('limit')).toBe('25')
    })
  })
})
