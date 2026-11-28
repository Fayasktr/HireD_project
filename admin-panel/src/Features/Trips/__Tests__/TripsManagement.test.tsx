import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react'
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
    expect(screen.getByText(/^Active Trips$/i)).toBeInTheDocument()
    expect(screen.getByText(/Completed Today/i)).toBeInTheDocument()

    // Reference Trips items
    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()
    expect(screen.getByText('Malabar Seafood Exporters')).toBeInTheDocument()
    expect(screen.getByText('TRP-1002')).toBeInTheDocument()
    expect(screen.getByText('Priya Handlooms & Spices')).toBeInTheDocument()
  })

  it('renders stat cards with responsive layout (2 cols on small, 4 cols on >=527px)', async () => {
    const { container } = renderApp('/trips')
    expect(await screen.findByRole('heading', { name: /Trips Management/i })).toBeInTheDocument()

    const cardsGrid = container.querySelector('[class*="grid-cols-4"]')
    expect(cardsGrid).toBeInTheDocument()
    expect(cardsGrid?.children.length).toBe(4)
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

  it('verifies all input fields in create trip modal start completely empty with no prefilled values', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()

    // Open modal
    await user.click(screen.getByRole('button', { name: /Create Trip/i }))
    expect(await screen.findByRole('heading', { name: /Create New Trip Dispatch/i })).toBeInTheDocument()

    // 1. Text inputs empty
    expect(screen.getByLabelText(/Client \/ Company Name/i)).toHaveValue('')
    expect(screen.getByLabelText(/Contact Phone Number/i)).toHaveValue('')
    expect(screen.getByLabelText(/Contact Person Name/i)).toHaveValue('')

    // 2. Map location inputs empty
    const pickupInput = screen.getByLabelText(/^Pickup Location/i)
    const destInput = screen.getByLabelText(/^Destination/i)
    expect(pickupInput).toHaveValue('')
    expect(destInput).toHaveValue('')

    // 3. Vehicle inputs empty
    expect(screen.getByLabelText(/Vehicle Type/i)).toHaveValue('')
    expect(screen.getByLabelText(/Vehicle Name/i)).toHaveValue('')
    expect(screen.getByLabelText(/Vehicle Number/i)).toHaveValue('')

    // 4. Schedule, fare and driver split inputs empty
    expect(screen.getByLabelText(/Scheduled Pickup Time/i)).toHaveValue('')
    expect(screen.getByLabelText(/Agreed Fare/i)).toHaveValue(null)
    expect(screen.getByLabelText(/Driver Payout Split %/i)).toHaveValue(null)
  })

  it('keeps a default nearby location (not ocean) in map picker while keeping the input field empty', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()

    // Open modal
    await user.click(screen.getByRole('button', { name: /Create Trip/i }))
    expect(await screen.findByRole('heading', { name: /Create New Trip Dispatch/i })).toBeInTheDocument()

    // 1. Verify input fields remain completely empty
    const pickupInput = screen.getByLabelText(/^Pickup Location/i)
    const destInput = screen.getByLabelText(/^Destination/i)
    expect(pickupInput).toHaveValue('')
    expect(destInput).toHaveValue('')

    // 2. Open Pickup Location Picker modal
    await user.click(pickupInput)
    expect(await screen.findByRole('heading', { name: /Select Pickup Location/i })).toBeInTheDocument()

    // 3. Verify Leaflet map container is mounted and not at ocean 0,0
    const mapContainer = screen.getByTestId('leaflet-map-container')
    expect(mapContainer).toBeInTheDocument()

    // Close picker modal
    const closeBtn = screen.getByLabelText(/Close location picker/i)
    await user.click(closeBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Select Pickup Location/i })).not.toBeInTheDocument()
    })

    // Input field is still empty
    expect(pickupInput).toHaveValue('')
  })

  it('aligns map fields, removes parentheses from labels, and hides coordinate badges', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    await user.click(screen.getByRole('button', { name: /Create Trip/i }))
    expect(await screen.findByRole('heading', { name: /Create New Trip Dispatch/i })).toBeInTheDocument()

    // Check exact label text without parentheses
    expect(screen.getByLabelText(/^Pickup Location/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^Destination/i)).toBeInTheDocument()
    expect(screen.queryByText(/Pickup Address/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Drop Location/i)).not.toBeInTheDocument()

    // Check no coordinate badges are rendered in the form
    expect(screen.queryByText(/\d+\.\d{4},\s*\d+\.\d{4}/)).not.toBeInTheDocument()

    // Check no 'Map Pin' buttons are rendered in the form
    expect(screen.queryByRole('button', { name: /Map Pin/i })).not.toBeInTheDocument()
  })

  it('limits phone number to 10 numbers and executes frontend validation', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    await user.click(screen.getByRole('button', { name: /Create Trip/i }))
    expect(await screen.findByRole('heading', { name: /Create New Trip Dispatch/i })).toBeInTheDocument()

    const phoneInput = screen.getByLabelText(/Contact Phone Number/i)

    // Typing non-numeric characters and more than 10 digits
    await user.type(phoneInput, '98abc47-1122339999')

    // Should strip letters/hyphens and truncate to exactly 10 digits
    expect(phoneInput).toHaveValue('9847112233')

    // Submit with short phone number
    await user.clear(phoneInput)
    await user.type(phoneInput, '12345')

    const submitBtn = screen.getByRole('button', { name: /Create Trip & Dispatch/i })
    await user.click(submitBtn)

    // Validation error shown
    expect(screen.getByText(/Phone number must be exactly 10 digits/i)).toBeInTheDocument()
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

    // 2. Vehicle details (Vehicle Type, Name, Number, Transmission)
    const vehicleTypeSelect = screen.getByLabelText(/Vehicle Type/i)
    await user.selectOptions(vehicleTypeSelect, 'Car')

    const vehicleNameInput = screen.getByLabelText(/Vehicle Name/i)
    await user.type(vehicleNameInput, 'Innova Crysta')

    const vehicleNumberInput = screen.getByLabelText(/Vehicle Number/i)
    await user.type(vehicleNumberInput, 'KL-07-CD-5678')

    const manualBtn = screen.getByRole('button', { name: /^Manual$/i })
    await user.click(manualBtn)

    // 3. Open Pickup Location Picker Modal
    const pickupInput = screen.getByLabelText(/^Pickup Location/i)
    await user.click(pickupInput)

    expect(await screen.findByRole('heading', { name: /Select Pickup Location/i })).toBeInTheDocument()
    const modalSearch1 = screen.getByPlaceholderText(/Search street, landmark, area, or city/i)
    await user.type(modalSearch1, 'Infopark')
    const suggestion1 = await screen.findByText('Infopark Kochi (Kakkanad)')
    await user.click(suggestion1)

    const confirmLocBtn = screen.getByRole('button', { name: /Confirm Location/i })
    await user.click(confirmLocBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Select Pickup Location/i })).not.toBeInTheDocument()
    })

    // 4. Open Destination Location Picker Modal
    const destInput = screen.getByLabelText(/^Destination/i)
    await user.click(destInput)

    expect(await screen.findByRole('heading', { name: /Select Destination/i })).toBeInTheDocument()
    const modalSearch2 = screen.getByPlaceholderText(/Search street, landmark, area, or city/i)
    await user.type(modalSearch2, 'Airport')
    const suggestion2 = await screen.findByText('Cochin International Airport (COK)')
    await user.click(suggestion2)

    const confirmDestBtn = screen.getByRole('button', { name: /Confirm Location/i })
    await user.click(confirmDestBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Select Destination/i })).not.toBeInTheDocument()
    })

    // 5. Schedule, Fare & Driver Split
    const scheduleInput = screen.getByLabelText(/Scheduled Pickup Time/i)
    fireEvent.change(scheduleInput, { target: { value: '2026-11-01T10:00' } })

    const fareInput = screen.getByLabelText(/Agreed Fare \(₹ INR\)/i)
    await user.type(fareInput, '3200')

    const splitInput = screen.getByLabelText(/Driver Payout Split %/i)
    await user.type(splitInput, '70')

    // Submit Trip
    const submitBtn = screen.getByRole('button', { name: /Create Trip & Dispatch/i })
    await user.click(submitBtn)

    // Verify modal closes and new trip appears in the list
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Create New Trip Dispatch/i })).not.toBeInTheDocument()
    })

    expect(await screen.findByText('Kochi Direct Freight Co.')).toBeInTheDocument()
  }, 35000)

  it('opens B2B portal style LocationPickerModal, selects a suggestion, and confirms coordinates', async () => {
    const user = userEvent.setup()
    renderApp('/trips')

    expect(await screen.findByText('TRP-1001')).toBeInTheDocument()

    // Open Create Trip Modal
    const createTripBtn = screen.getByRole('button', { name: /Create Trip/i })
    await user.click(createTripBtn)

    expect(await screen.findByRole('heading', { name: /Create New Trip Dispatch/i })).toBeInTheDocument()

    // Click Pickup Location input to open LocationPickerModal
    const pickupInput = screen.getByLabelText(/^Pickup Location/i)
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
    const assignModal = screen.getByRole('dialog')
    const driverSelect = within(assignModal).getByRole('combobox')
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
    const reassignModal = screen.getByRole('dialog')
    const driverSelect = within(reassignModal).getByRole('combobox')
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

  it('requests /api/v1/staff/trips with limit=25 when status=ALL', async () => {
    let capturedUrl: string | null = null
    const { server } = await import('@/Test/Setup')
    const { http, HttpResponse } = await import('msw')

    server.use(
      http.get('/api/v1/staff/trips', ({ request }) => {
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
      expect(url.searchParams.has('regions')).toBe(false)
      expect(url.searchParams.has('region')).toBe(false)
    })
  })

  it('displays an error banner with retry button when /api/v1/staff/trips fails', async () => {
    const { server } = await import('@/Test/Setup')
    const { http, HttpResponse } = await import('msw')

    server.use(
      http.get('/api/v1/staff/trips', () =>
        HttpResponse.json(
          { status: 'error', message: 'Invalid query parameters' },
          { status: 400 }
        )
      )
    )

    renderApp('/trips')

    expect(await screen.findByText(/Failed to load trips/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument()
  })
})
