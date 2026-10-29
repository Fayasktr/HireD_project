import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase } from '@/Test/Handlers'

function renderApp(initialPath = '/dashboard') {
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

describe('Operations Dashboard & Executive Analytics Suite', () => {
  beforeEach(() => {
    resetTestDatabase()
    useAuthStore.getState().clearSession()

    // Sign in active admin
    useAuthStore.getState().setSession({
      accessToken: 'valid_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_ops_001',
        email: 'operations@hired.com',
        name: 'Operations Admin',
        isSuperAdmin: true,
        role: 'SUPER_ADMIN',
      },
    })
  })

  it('1. renders executive dashboard header and all primary stat cards without telemetry telemetry badge', async () => {
    renderApp('/dashboard')

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    // Telemetry badge has been moved exclusively to live tracking desk per user specifications
    expect(screen.queryByText('Live Telemetry')).not.toBeInTheDocument()

    // Primary View Stat Cards: no of orders, total revenue, total companies, active drivers
    await waitFor(() => {
      expect(screen.getByTestId('stat-card-total-orders')).toBeInTheDocument()
      expect(screen.getByTestId('stat-card-total-revenue')).toBeInTheDocument()
      expect(screen.getByTestId('stat-card-total-companies')).toBeInTheDocument()
      expect(screen.getByTestId('stat-card-active-drivers')).toBeInTheDocument()
    })

    expect(within(screen.getByTestId('stat-card-total-orders')).getByText('Total Orders')).toBeInTheDocument()
    expect(within(screen.getByTestId('stat-card-total-revenue')).getByText('Total Revenue')).toBeInTheDocument()
    expect(within(screen.getByTestId('stat-card-total-companies')).getByText('Total Companies')).toBeInTheDocument()
    expect(within(screen.getByTestId('stat-card-active-drivers')).getByText('Active Fleet Drivers')).toBeInTheDocument()

    // Compact stat cards match concern handling desk sizing and omit Quick View label
    expect(screen.getByTestId('stat-card-total-orders')).toHaveClass('p-4')
    expect(screen.queryByText(/quick view/i)).not.toBeInTheDocument()

    // Secondary metrics
    expect(screen.getByText('Order Fulfillment')).toBeInTheDocument()
    expect(screen.getByText('Active Trips')).toBeInTheDocument()
    expect(screen.getByText('Average Order Size')).toBeInTheDocument()
  })

  it('2. renders the interactive Orders Graph with SVG canvas and legend indicators', async () => {
    renderApp('/dashboard')

    expect(await screen.findByTestId('orders-trend-chart')).toBeInTheDocument()
    expect(screen.getByTestId('orders-chart-svg')).toBeInTheDocument()

    expect(screen.getByText('Orders Volume & Transit Pacing')).toBeInTheDocument()
    expect(screen.getByText('Completed / Approved')).toBeInTheDocument()
    expect(screen.getByText('Received (Pending)')).toBeInTheDocument()

    // Metric highlights beneath chart
    expect(screen.getByText('Peak Dispatch Window')).toBeInTheDocument()
    expect(screen.getByText('Average Throughput')).toBeInTheDocument()
    expect(screen.getByText('Window Freight Volume')).toBeInTheDocument()
  })

  it('3. supports switching between Day, Month, and Custom Range filters', async () => {
    const user = userEvent.setup()
    renderApp('/dashboard')

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()

    const dayBtn = screen.getByRole('tab', { name: /^Day$/i })
    const monthBtn = screen.getByRole('tab', { name: /^Month$/i })
    const customBtn = screen.getByRole('tab', { name: /^Custom Range$/i })

    expect(dayBtn).toBeInTheDocument()
    expect(monthBtn).toBeInTheDocument()
    expect(customBtn).toBeInTheDocument()

    // By default, Month is active
    expect(screen.getByLabelText('Select target month')).toBeInTheDocument()

    // Switch to Day filter
    await user.click(dayBtn)
    expect(screen.getByLabelText('Select target day')).toBeInTheDocument()
    expect(screen.getByText(/^Day:/i)).toBeInTheDocument()

    // Switch to Custom Range filter
    await user.click(customBtn)
    expect(screen.getByLabelText('Start date')).toBeInTheDocument()
    expect(screen.getByLabelText('End date')).toBeInTheDocument()
    expect(screen.getByText(/^Range:/i)).toBeInTheDocument()

    // Switch back to Month
    await user.click(monthBtn)
    expect(screen.getByLabelText('Select target month')).toBeInTheDocument()
  })

  it('4. updates target day and custom date inputs seamlessly', async () => {
    const user = userEvent.setup()
    renderApp('/dashboard')

    const dayBtn = screen.getByRole('tab', { name: /^Day$/i })
    await user.click(dayBtn)

    const dateInput = screen.getByLabelText('Select target day')
    fireEvent.change(dateInput, { target: { value: '2026-10-22' } })

    expect(screen.getByText('Day: 2026-10-22')).toBeInTheDocument()

    // Switch to Custom Range and change dates
    const customBtn = screen.getByRole('tab', { name: /^Custom Range$/i })
    await user.click(customBtn)

    const startInput = screen.getByLabelText('Start date')
    const endInput = screen.getByLabelText('End date')

    fireEvent.change(startInput, { target: { value: '2026-10-01' } })
    fireEvent.change(endInput, { target: { value: '2026-10-31' } })

    expect(screen.getByText('Range: 2026-10-01 → 2026-10-31')).toBeInTheDocument()
  })

  it('5. displays Recent Operations feed and Corporate Client Accounts cards', async () => {
    renderApp('/dashboard')

    expect(await screen.findByText('Recent Operations Feed')).toBeInTheDocument()
    expect(screen.getByText('Corporate Client Accounts')).toBeInTheDocument()

    // Quick links exist
    expect(screen.getByRole('link', { name: /View All Orders/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View All Accounts/i })).toBeInTheDocument()
  })
})
