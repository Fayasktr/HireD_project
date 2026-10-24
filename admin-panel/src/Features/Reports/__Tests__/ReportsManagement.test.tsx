import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'

function renderApp(initialPath = '/reports') {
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

describe('Admin Operational Reports & Executive Analytics Suite (PRD A-13 / ADM-040 to ADM-046)', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()

    // Sign in active operations / analytics admin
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

  it('1. renders Operational Reports dashboard header, time horizon toolbar, and all 7 report tabs', async () => {
    renderApp('/reports')

    expect(await screen.findByText('Operational Reports & Analytics')).toBeInTheDocument()
    expect(screen.getByText('PRD A-13')).toBeInTheDocument()
    expect(screen.getByText(/Time Horizon:/i)).toBeInTheDocument()

    // Verify presence of all 7 tabs
    expect(screen.getByRole('button', { name: /^Fleet Overview$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Order Channels$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Billing Discrepancies/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Driver SLA Breaches$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Client Performance$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Driver Settlements$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Staff Productivity$/i })).toBeInTheDocument()
  })

  it('2. displays Fleet Overview (ADM-044 / US-093) with today orders, in-transit, assigned, completed, and hourly throughput', async () => {
    renderApp('/reports')

    expect(await screen.findByText('Today Orders Placed')).toBeInTheDocument()
    expect(screen.getByText('In-Transit Freight')).toBeInTheDocument()
    expect(screen.getByText('Dispatched & Assigned')).toBeInTheDocument()
    expect(screen.getByText('Completed Today')).toBeInTheDocument()
    expect(screen.getByText('Fleet Utilization Rate')).toBeInTheDocument()

    // Hourly throughput table
    expect(screen.getByText('Hourly Dispatch & Completion Throughput')).toBeInTheDocument()
    expect(screen.getByText('08:00')).toBeInTheDocument()
    expect(screen.getByText('10:00')).toBeInTheDocument()

    // Status distribution
    expect(screen.getByText('Trip Status Breakdown')).toBeInTheDocument()
    expect(screen.getByText('CLOSED')).toBeInTheDocument()
  })

  it('3. displays Order Intake Channels Report (ADM-045 / US-094) comparing B2B Portal vs Phone/WhatsApp dispatch', async () => {
    const user = userEvent.setup()
    renderApp('/reports')

    const channelsTab = await screen.findByRole('button', { name: /^Order Channels$/i })
    await user.click(channelsTab)

    expect(await screen.findByText('B2B Self-Service Portal')).toBeInTheDocument()
    expect(screen.getByText('Manual Dispatch (Phone / WhatsApp)')).toBeInTheDocument()
    expect(screen.getByText(/Direct client online order placement/i)).toBeInTheDocument()
    expect(screen.getByText(/Commercial Orders Status Distribution/i)).toBeInTheDocument()
  })

  it('4. audits Billing Issues & Discrepancies (ADM-040 / US-089) with issue type filters and variance thresholds', async () => {
    const user = userEvent.setup()
    renderApp('/reports')

    const billingTab = await screen.findByRole('button', { name: /Billing Discrepancies/i })
    await user.click(billingTab)

    // Summary cards
    expect(await screen.findByText('Total Discrepancies')).toBeInTheDocument()
    expect(screen.getByText('Total Variance Amount')).toBeInTheDocument()
    expect(screen.getAllByText('Fare Overrides')[0]).toBeInTheDocument()
    expect(screen.getByText(/Excess Expenses/i)).toBeInTheDocument()
    expect(screen.getAllByText('Split Mismatches')[0]).toBeInTheDocument()

    // Table rows
    expect(screen.getByText('TRP-2026-0042')).toBeInTheDocument()
    expect(screen.getByText('Acme Logistics Ltd')).toBeInTheDocument()

    // Filter by issue type: Fare Overrides
    const fareOverrideFilter = screen.getByRole('button', { name: /^Fare Overrides$/i })
    await user.click(fareOverrideFilter)

    await waitFor(() => {
      expect(screen.getByText('TRP-2026-0042')).toBeInTheDocument()
      expect(screen.queryByText('TRP-2026-0056')).not.toBeInTheDocument() // filtered out (was EXPENSE_OVER_THRESHOLD)
    })
  })

  it('5. audits Driver Delays & SLA Breaches (ADM-041 / US-090) with severity filtering and emergency incident correlation', async () => {
    const user = userEvent.setup()
    renderApp('/reports')

    const delaysTab = await screen.findByRole('button', { name: /^Driver SLA Breaches$/i })
    await user.click(delaysTab)

    // Summary cards
    expect(await screen.findByText('SLA Breach Rate')).toBeInTheDocument()
    expect(screen.getByText('Average Delay')).toBeInTheDocument()
    expect(screen.getByText('Critical SLA Breaches')).toBeInTheDocument()
    expect(screen.getByText('Incidents Correlated')).toBeInTheDocument()

    // Row check
    expect(screen.getByText('TRP-2026-0089')).toBeInTheDocument()
    expect(screen.getByText(/Traffic congestion on national highway/i)).toBeInTheDocument()

    // Filter by Critical Breaches
    const criticalFilter = screen.getByRole('button', { name: /Critical Breaches/i })
    await user.click(criticalFilter)

    await waitFor(() => {
      expect(screen.getByText('TRP-2026-0089')).toBeInTheDocument()
      expect(screen.queryByText('TRP-2026-0104')).not.toBeInTheDocument() // filtered out (was MODERATE)
    })
  })

  it('6. tracks Client Volume & Account Performance (ADM-042 / US-091) with order count and spend ledgers', async () => {
    const user = userEvent.setup()
    renderApp('/reports')

    const clientTab = await screen.findByRole('button', { name: /^Client Performance$/i })
    await user.click(clientTab)

    // KPI cards
    expect(await screen.findByText('Corporate Partners')).toBeInTheDocument()
    expect(screen.getByText('Total Platform Revenue')).toBeInTheDocument()
    expect(screen.getByText('Avg Order Value (AOV)')).toBeInTheDocument()

    // Clients
    expect(screen.getByText('FastTrack Logistics Pvt Ltd')).toBeInTheDocument()
    expect(screen.getByText('Delta Freight Logistics')).toBeInTheDocument()
  })

  it('7. audits Driver Payout & Earnings Settlement Ledger (ADM-043 / US-092) with status filtering', async () => {
    const user = userEvent.setup()
    renderApp('/reports')

    const payoutsTab = await screen.findByRole('button', { name: /^Driver Settlements$/i })
    await user.click(payoutsTab)

    // Summary cards
    expect(await screen.findByText('Gross Trip Earnings')).toBeInTheDocument()
    expect(screen.getByText('Approved Expenses')).toBeInTheDocument()
    expect(screen.getByText('Total Net Payable')).toBeInTheDocument()
    expect(screen.getAllByText('Pending Settlement')[0]).toBeInTheDocument()

    // Drivers
    expect(screen.getByText('Rajesh Kumar')).toBeInTheDocument()
    expect(screen.getByText('Suresh Babu')).toBeInTheDocument()

    // Filter by Settled & Credited
    const creditedFilter = screen.getByRole('button', { name: /^Settled & Credited$/i })
    await user.click(creditedFilter)

    await waitFor(() => {
      expect(screen.getByText('Suresh Babu')).toBeInTheDocument()
      expect(screen.queryByText('Rajesh Kumar')).not.toBeInTheDocument() // filtered out (was PENDING)
    })
  })

  it('8. monitors Driver Staff Shift Work & Fleet Mileage (ADM-046 / US-095) with vehicle category filter', async () => {
    const user = userEvent.setup()
    renderApp('/reports')

    const workTab = await screen.findByRole('button', { name: /^Staff Productivity$/i })
    await user.click(workTab)

    // Summary cards
    expect(await screen.findByText('Drivers Audited')).toBeInTheDocument()
    expect(screen.getByText('Logged Duty Hours')).toBeInTheDocument()
    expect(screen.getByText('Total Distance Hauled')).toBeInTheDocument()
    expect(screen.getByText('Trip Success Rate')).toBeInTheDocument()
    expect(screen.getByText('On-Time Arrival Rate')).toBeInTheDocument()

    // Table rows
    expect(screen.getByText('Rajesh Kumar')).toBeInTheDocument()
    expect(screen.getByText('Executive Sedan')).toBeInTheDocument()

    // Filter vehicle category
    const vehicleInput = screen.getByPlaceholderText(/e\.g\. Sedan, SUV, Van/i)
    fireEvent.change(vehicleInput, { target: { value: 'SUV' } })

    await waitFor(() => {
      expect(screen.getByText('Suresh Babu')).toBeInTheDocument()
      expect(screen.queryByText('Executive Sedan')).not.toBeInTheDocument()
    })
  })

  it('9. triggers CSV export download for active operational report', async () => {
    const user = userEvent.setup()
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:mock-url')
    globalThis.URL.revokeObjectURL = vi.fn()

    renderApp('/reports')

    expect(await screen.findByText('Hourly Dispatch & Completion Throughput')).toBeInTheDocument()

    const exportBtn = screen.getByRole('button', { name: /export report to csv/i })
    await user.click(exportBtn)

    expect(clickSpy).toHaveBeenCalled()
    clickSpy.mockRestore()
  })

  it('10. handles date preset filters (Today, Last 7 Days, Month-to-Date, All Time)', async () => {
    const user = userEvent.setup()
    renderApp('/reports')

    const todayPreset = await screen.findByRole('button', { name: /^Today$/i })
    await user.click(todayPreset)

    const fromInput = screen.getByLabelText(/From:/i) as HTMLInputElement
    const todayStr = new Date().toISOString().split('T')[0]
    expect(fromInput.value).toBe(todayStr)

    const allTimePreset = screen.getByRole('button', { name: /^All Time$/i })
    await user.click(allTimePreset)

    expect(fromInput.value).toBe('')
  })
})
