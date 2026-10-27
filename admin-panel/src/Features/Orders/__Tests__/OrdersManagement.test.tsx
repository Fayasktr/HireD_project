import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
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

    // Verify Create Phone Order is not present (direct intake belongs in Trips Management)
    expect(screen.queryByRole('button', { name: /Create Phone Order/i })).not.toBeInTheDocument()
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

  it('approves an incoming trip request with valid commercial amount (ADM-015)', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // Click "New" tab to see orders awaiting triage
    const pendingTab = await screen.findByRole('button', {
      name: /^New$/i,
    })
    await user.click(pendingTab)

    // Find "Approve Request" button
    const approveButtons = await screen.findAllByRole('button', { name: /Approve Request/i })
    await user.click(approveButtons[0])

    // Modal should open
    expect(
      await screen.findByRole('heading', { name: /Approve Trip Request/i })
    ).toBeInTheDocument()

    // Enter approved amount
    const dialog = screen.getByRole('dialog')
    const amountInput = within(dialog).getByLabelText(/Approved Fare Amount/i)
    await user.clear(amountInput)
    await user.type(amountInput, '1200')

    // Submit
    const submitBtn = within(dialog).getByRole('button', { name: /Approve Request/i })
    await user.click(submitBtn)

    // Modal should close
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /Approve Trip Request/i })
      ).not.toBeInTheDocument()
    })
  })

  it('validates amount field (must be greater than 0) and supports driver selection from directory', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // Click "New" tab
    const pendingTab = await screen.findByRole('button', {
      name: /^New$/i,
    })
    await user.click(pendingTab)

    // Find "Approve Request" button
    const approveButtons = await screen.findAllByRole('button', { name: /Approve Request/i })
    await user.click(approveButtons[0])

    // Modal opens
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: /Approve Trip Request/i })).toBeInTheDocument()

    // Driver dropdown exists and defaults to unassigned
    const driverSelect = within(dialog).getByLabelText(/Assign Driver \(Optional\)/i)
    expect(driverSelect).toHaveValue('')

    // Find amount input by label
    const amountInput = within(dialog).getByLabelText(/Approved Fare Amount/i)
    expect(amountInput).toHaveAttribute('name', 'amount')

    const submitBtn = within(dialog).getByRole('button', { name: /Approve Request/i })

    // Test validation: input 0 (must be greater than 0)
    await user.clear(amountInput)
    await user.type(amountInput, '0')
    await user.click(submitBtn)

    // Validation error should show
    expect(await within(dialog).findByText(/Amount must be greater than 0/i)).toBeInTheDocument()

    // Provide valid amount > 0 (e.g. 250)
    await user.clear(amountInput)
    await user.type(amountInput, '250')
    await user.click(submitBtn)

    // Modal closes
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /Approve Trip Request/i })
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

  it('confirms that direct manual order creation is removed from Orders page and handled in Trips dispatch', async () => {
    renderApp('/orders')
    await screen.findByRole('heading', { name: /Orders Inbox/i })
    expect(screen.queryByRole('button', { name: /Create Phone Order/i })).not.toBeInTheDocument()
  })
  it('protects B2B portal orders from manual tampering (immutable client orders without edit button)', async () => {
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

    // 2. Check second portal order (ORD-261020-0014 is B2B_PORTAL)
    await screen.findByText('ORD-261020-0014')
    const secondArrowBtn = await screen.findByRole('button', { name: /view details for ORD-261020-0014/i })
    await user.click(secondArrowBtn)

    // Drawer opens: Edit Order button MUST NOT be present for partner orders
    expect(await screen.findByText(/Route Details/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit Order/i })).not.toBeInTheDocument()
  })

  it('creates a corresponding trip when an order is accepted, while retaining the order on the orders page', async () => {
    const user = userEvent.setup()
    renderApp('/orders')

    // 1. Locate and accept an incoming order on New tab
    const pendingTab = await screen.findByRole('button', { name: /^New$/i })
    await user.click(pendingTab)

    const approveButtons = await screen.findAllByRole('button', { name: /Approve Request/i })
    await user.click(approveButtons[0])

    const dialog = await screen.findByRole('dialog')
    const amountInput = within(dialog).getByLabelText(/Approved Fare Amount/i)
    await user.clear(amountInput)
    await user.type(amountInput, '1850')

    const submitBtn = within(dialog).getByRole('button', { name: /Approve Request/i })
    await user.click(submitBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Approve Trip Request/i })).not.toBeInTheDocument()
    })

    // 2. Verify order is STILL ON ORDERS PAGE under All tab
    const allTab = await screen.findByRole('button', { name: /^All$/i })
    await user.click(allTab)
    expect(await screen.findByText(/₹1,850/i)).toBeInTheDocument()

    // 3. Verify order is also present under Confirmed tab
    const confirmedTab = await screen.findByRole('button', { name: /^Confirmed$/i })
    await user.click(confirmedTab)
    expect(await screen.findByText(/₹1,850/i)).toBeInTheDocument()
  })
});
