import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ClientPerformanceReportView } from '../Components/ClientPerformanceReportView'
import { ReportsPage } from '../Pages/ReportsPage'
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

describe('HireD Revenue & Financial Intelligence Center (/reports)', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()

    useAuthStore.getState().setSession({
      accessToken: 'valid_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_fin_001',
        email: 'finance@hired.com',
        name: 'Finance Admin',
        isSuperAdmin: true,
        role: 'SUPER_ADMIN',
      },
    })
  })

  it('1. renders Revenue & Financial header, time horizon toolbar, and all 4 revenue tabs', async () => {
    renderApp('/reports')

    expect(await screen.findByRole('heading', { name: 'Revenue & Reports' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /All Time/i })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /Filter by region/i })).toBeInTheDocument()

    expect(screen.getByRole('button', { name: /Revenue & Margin/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Client Revenue/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Driver Payouts/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Billing Audit/i })).toBeInTheDocument()

    // Operational trip-tracking tabs are no longer part of /reports
    expect(screen.queryByRole('button', { name: /Fleet Overview/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Driver SLA Breaches/i })).not.toBeInTheDocument()
  })

  it('2. loads Revenue & Margin Overview by default with Gross Revenue, Net Margin, Channel Split, and Top Clients', async () => {
    renderApp('/reports')

    expect(await screen.findByText('FastTrack Logistics Pvt Ltd')).toBeInTheDocument()
    expect(screen.getByText(/₹5,40,000\.00/)).toBeInTheDocument()
    expect(screen.getByText('Net Platform Margin')).toBeInTheDocument()
    expect(screen.getByText(/₹1,50,500\.00/)).toBeInTheDocument()
  })

  it('3. switches to Client Revenue tab and renders corporate partner billing & drill-down links', async () => {
    const user = userEvent.setup()
    renderApp('/reports')

    const clientTabBtn = await screen.findByRole('button', { name: /Client Revenue/i })
    await user.click(clientTabBtn)

    expect(await screen.findByText(/Platform Revenue/i)).toBeInTheDocument()
    expect(screen.getByText(/FastTrack Logistics Pvt Ltd/i)).toBeInTheDocument()
    expect(screen.getByText(/Delta Freight Logistics/i)).toBeInTheDocument()

    const link = screen.getByRole('link', { name: /FastTrack Logistics Pvt Ltd/i })
    expect(link).toHaveAttribute('href', '/companies/comp-001')
  })

  it('4. switches to Driver Payouts tab, displays driver model breakdown, and filters by driverType and payoutStatus', async () => {
    const user = userEvent.setup()
    renderApp('/reports')

    const payoutsTabBtn = await screen.findByRole('button', { name: /Driver Payouts/i })
    await user.click(payoutsTabBtn)

    expect(await screen.findByText(/Salaried Drivers/i)).toBeInTheDocument()
    expect(screen.getByText(/Fixed Salary: ₹25,000\.00/i)).toBeInTheDocument()
    expect(screen.getByText(/Commission Drivers/i)).toBeInTheDocument()
    expect(screen.getByText(/Outsourced Drivers/i)).toBeInTheDocument()
    expect(screen.getByText(/Rajesh Kumar/i)).toBeInTheDocument()

    // Expand trip-level breakdown (FR-703)
    const expandBtn = screen.getByRole('button', { name: /Toggle trip breakdown for Rajesh Kumar/i })
    await user.click(expandBtn)
    expect(await screen.findByText('TRP-2026-0042')).toBeInTheDocument()
    expect(screen.getByText(/v2\.1-Kerala/i)).toBeInTheDocument()

    // Filter by Outsourced model
    const outsourcedBtn = screen.getByRole('button', { name: /^Outsourced$/i })
    await user.click(outsourcedBtn)

    await waitFor(() => {
      expect(screen.getByText(/Anand Verma/i)).toBeInTheDocument()
      expect(screen.queryByText(/Suresh Babu/i)).not.toBeInTheDocument()
    })

    // Reset model to All Models and filter by CREDITED status
    await user.click(screen.getByRole('button', { name: /All Models/i }))
    await user.click(screen.getByRole('button', { name: /Settled & Credited/i }))

    await waitFor(() => {
      expect(screen.getByText(/Suresh Babu/i)).toBeInTheDocument()
      expect(screen.queryByText(/Rajesh Kumar/i)).not.toBeInTheDocument()
    })
  })

  it('5. switches to Billing Audit tab and filters discrepancy items by issue type', async () => {
    const user = userEvent.setup()
    renderApp('/reports')

    const billingTabBtn = await screen.findByRole('button', { name: /Billing Audit/i })
    await user.click(billingTabBtn)

    expect(await screen.findByText('TRP-2026-0042')).toBeInTheDocument()
    expect(screen.getByText('TRP-2026-0056')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Distance Mismatch/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Manual \/ Back-Dated Hold/i })).toBeInTheDocument()

    const overrideBtn = screen.getByRole('button', { name: /Fare Overrides/i })
    await user.click(overrideBtn)

    await waitFor(() => {
      expect(screen.getByText('TRP-2026-0042')).toBeInTheDocument()
      expect(screen.queryByText('TRP-2026-0056')).not.toBeInTheDocument()
    })
  })

  it('6. handles time horizon preset switching and triggers CSV export cleanly', async () => {
    const user = userEvent.setup()
    renderApp('/reports')

    expect(await screen.findByText('FastTrack Logistics Pvt Ltd')).toBeInTheDocument()

    const last7Btn = screen.getByRole('button', { name: /Last 7 Days/i })
    await user.click(last7Btn)

    const dateInputs = document.querySelectorAll('input[type="date"]')
    expect(dateInputs.length).toBe(2)
    const startVal = (dateInputs[0] as HTMLInputElement).value
    const endVal = (dateInputs[1] as HTMLInputElement).value
    expect(startVal).not.toBe('')
    expect(endVal).not.toBe('')

    const originalCreateObjectURL = URL.createObjectURL
    const originalRevokeObjectURL = URL.revokeObjectURL
    const mockCreateObjectURL = vi.fn(() => 'blob:http://localhost/csv-mock')
    const mockRevokeObjectURL = vi.fn()
    URL.createObjectURL = mockCreateObjectURL
    URL.revokeObjectURL = mockRevokeObjectURL

    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const exportBtn = screen.getByRole('button', { name: /Export report to CSV/i })
    fireEvent.click(exportBtn)

    expect(mockCreateObjectURL).toHaveBeenCalled()
    expect(clickSpy).toHaveBeenCalled()

    URL.createObjectURL = originalCreateObjectURL
    URL.revokeObjectURL = originalRevokeObjectURL
    clickSpy.mockRestore()
  })

  it('7. restricts financial reports view for non-finance roles (e.g. OPERATIONS_EXECUTIVE)', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'valid_ops_token',
      expiresIn: 900,
      admin: {
        id: 'adm_ops_002',
        email: 'ops.exec@hired.com',
        name: 'Ops Executive',
        isSuperAdmin: false,
        role: 'OPERATIONS_EXECUTIVE',
      },
    })

    const testQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    render(
      <QueryClientProvider client={testQueryClient}>
        <MemoryRouter>
          <ReportsPage />
        </MemoryRouter>
      </QueryClientProvider>
    )

    expect(await screen.findByText(/Financial Reports Restricted/i)).toBeInTheDocument()
  })

  it('8. hides revenue financials in ClientPerformanceReportView when canViewPrices is false', () => {
    render(
      <MemoryRouter>
        <ClientPerformanceReportView
          canViewPrices={false}
          minOrders={undefined}
          onMinOrdersChange={vi.fn()}
          data={{
            summary: {
              totalClientsCount: 2,
              totalOrdersPlaced: 50,
              overallPlatformCompletionRate: 90,
              totalPlatformRevenue: 150000,
              averageOrderValue: 3000,
            },
            pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
            items: [
              {
                companyId: 'comp-1',
                companyName: 'Alpha Logistics',
                totalOrders: 50,
                completedOrders: 45,
                cancelledOrders: 5,
                inProgressOrders: 0,
                completionRate: 90,
                cancellationRate: 10,
                totalSpend: 150000,
                averageOrderValue: 3000,
              },
            ],
          }}
        />
      </MemoryRouter>
    )

    expect(screen.getByText('Corporate Partners')).toBeInTheDocument()
    expect(screen.queryByText('Platform Revenue')).not.toBeInTheDocument()
    expect(screen.queryByText(/₹1,50,000/)).not.toBeInTheDocument()
  })
})
