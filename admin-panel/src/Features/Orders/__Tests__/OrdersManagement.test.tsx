import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase } from '@/Test/Handlers'

function renderApp(initialPath = '/orders') {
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

describe('Operations & Pricing Desk (Admin Orders) Suite (ADM-012 to ADM-019)', () => {
  beforeEach(() => {
    resetTestDatabase()
    useAuthStore.getState().clearSession()

    // Sign in an active operations admin
    useAuthStore.getState().setSession({
      accessToken: 'valid_operations_token',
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

  it('renders Central Orders Triage Inbox with KPI summary and triage queue (ADM-013)', async () => {
    renderApp('/orders')

    // Verify main header
    expect(
      await screen.findByRole('heading', { name: /Orders Inbox/i })
    ).toBeInTheDocument()

    // Verify display metrics summary cards
    expect(screen.getByText(/Total Orders/i)).toBeInTheDocument()
    expect(screen.getAllByText(/New Orders/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Confirmed/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Assigned/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Declined/i).length).toBeGreaterThan(0)

    // Verify Create Phone Order action button
    expect(screen.getByRole('button', { name: /Create Phone Order/i })).toBeInTheDocument()
  })

  it('filters orders by clicking status tabs in triage queue', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // Find and click "Confirmed" tab
    const acceptedTab = await screen.findByRole('button', {
      name: /^Confirmed$/i,
    })
    await user.click(acceptedTab)

    // Table should display the confirmed order ORD-261020-0014
    await waitFor(() => {
      expect(screen.getByText('ORD-261020-0014')).toBeInTheDocument()
    })
  })

  it('opens order inspection slide-over drawer when right arrow button is clicked (ADM-014)', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // Trigger details drawer via the right arrow button
    const viewDetailsBtn = await screen.findByRole('button', {
      name: /view details for ORD-261020-0012/i,
    })
    await user.click(viewDetailsBtn)

    // Drawer should open with details in plain English
    expect(await screen.findByText(/Route Details/i)).toBeInTheDocument()
    expect(screen.getByText(/Client Information/i)).toBeInTheDocument()
    expect(screen.getByText(/Vehicle Details/i)).toBeInTheDocument()
  })

  it('confirms agreed commercial fare and generates delivery OTP (ADM-015)', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // Click "New" tab to see orders awaiting fare
    const pendingTab = await screen.findByRole('button', {
      name: /^New$/i,
    })
    await user.click(pendingTab)

    // Find "Confirm Fare" button
    const confirmButtons = await screen.findAllByRole('button', { name: /Confirm Fare/i })
    await user.click(confirmButtons[0])

    // Modal should open
    expect(
      await screen.findByRole('heading', { name: /Confirm Commercial Fare & Accept Order/i })
    ).toBeInTheDocument()

    // Enter agreed fare amount
    const fareInput = screen.getByLabelText(/Agreed Commercial Fare/i)
    await user.clear(fareInput)
    await user.type(fareInput, '14500')

    // Submit
    const submitBtn = screen.getByRole('button', { name: /Confirm Fare & Issue OTP/i })
    await user.click(submitBtn)

    // Modal should close
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /Confirm Commercial Fare & Accept Order/i })
      ).not.toBeInTheDocument()
    })
  })

  it('declines unserviceable order with mandatory rejection justification (ADM-016)', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // Click "New" tab
    const pendingTab = await screen.findByRole('button', {
      name: /^New$/i,
    })
    await user.click(pendingTab)

    // Find "Decline" button in table row
    const declineButtons = await screen.findAllByRole('button', { name: /^Decline$/ })
    await user.click(declineButtons[0])

    // Modal should open
    expect(
      await screen.findByRole('heading', { name: /Decline Order Request/i })
    ).toBeInTheDocument()

    // Try submitting without minimum 5 characters
    const reasonInput = screen.getByLabelText(/Reason for Declining/i)
    await user.type(reasonInput, 'Bad')
    const submitBtn = screen.getByRole('button', { name: /^Decline Order$/i })
    await user.click(submitBtn)

    // Validation error should show
    expect(
      await screen.findByText(/Please provide a mandatory decline reason of at least 5 characters/i)
    ).toBeInTheDocument()

    // Type valid reason and submit
    await user.clear(reasonInput)
    await user.type(
      reasonInput,
      'Heavy specialized trailer fleet unavailable for requested evening pickup window.'
    )
    await user.click(submitBtn)

    // Modal should close
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /Decline Order Request/i })
      ).not.toBeInTheDocument()
    })
  }, 15000)

  it('intakes a manual phone/WhatsApp order booking wizard (ADM-012)', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // Click "Create Phone Order"
    const createBtn = await screen.findByRole('button', { name: /Create Phone Order/i })
    await user.click(createBtn)

    // Wizard modal should open
    expect(
      await screen.findByRole('heading', { name: /Create Phone Order/i })
    ).toBeInTheDocument()

    // Fill in required fields
    const pickupInput = screen.getByLabelText(/Pickup Address/i)
    await user.type(pickupInput, 'Kochi Port Cargo Hub')

    const dropInput = screen.getByLabelText(/Drop Destination/i)
    await user.type(dropInput, 'Kalamassery Logistics Hub')

    const callerNameInput = screen.getByLabelText(/Contact Person Name/i)
    await user.type(callerNameInput, 'Fayas Operations')

    const callerPhoneInput = screen.getByLabelText(/Contact Mobile/i)
    await user.type(callerPhoneInput, '9876543210')

    // Submit booking
    const submitBtn = screen.getByRole('button', { name: /^Create Order$/i })
    await user.click(submitBtn)

    // Modal should close upon successful intake
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /Create Phone Order/i })
      ).not.toBeInTheDocument()
    })
  }, 15000)
  it('allows operations admin to edit a manual phone/WhatsApp order, but does not allow editing portal orders', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // 1. Check portal order (ORD-261020-0012 is B2B_PORTAL)
    await screen.findByText('ORD-261020-0012')
    const portalArrowBtn = await screen.findByRole('button', { name: /view details for ORD-261020-0012/i })
    await user.click(portalArrowBtn)

    // Drawer opens: Edit Order button MUST NOT be present
    expect(await screen.findByText(/Route Details/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit Order/i })).not.toBeInTheDocument()

    // Close drawer
    const closeBtn = screen.getByTitle('Close')
    await user.click(closeBtn)

    // Wait for drawer to close
    await waitFor(() => {
      expect(screen.queryByText(/Route Details/i)).not.toBeInTheDocument()
    })

    // 2. Check manual order (ORD-261020-0014 is PHONE_WHATSAPP)
    await screen.findByText('ORD-261020-0014')
    const phoneArrowBtn = await screen.findByRole('button', { name: /view details for ORD-261020-0014/i })
    await user.click(phoneArrowBtn)

    // Drawer opens: Edit Order button MUST be present
    expect(await screen.findByText(/Route Details/i)).toBeInTheDocument()
    const editBtn = await screen.findByRole('button', { name: /Edit Order/i })
    expect(editBtn).toBeInTheDocument()

    // Click Edit Order to open edit modal
    await user.click(editBtn)
    expect(await screen.findByRole('heading', { name: /Edit Phone \/ WhatsApp Order/i })).toBeInTheDocument()

    // Modify pickup address
    const pickupInput = screen.getByLabelText(/Pickup Address/i)
    await user.clear(pickupInput)
    await user.type(pickupInput, 'Updated Willingdon Port Cargo Gate 2')

    // Submit changes
    const saveBtn = screen.getByRole('button', { name: /Save Changes/i })
    await user.click(saveBtn)

    // Modal should close
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Edit Phone \/ WhatsApp Order/i })).not.toBeInTheDocument()
    })
  }, 15000)
});
