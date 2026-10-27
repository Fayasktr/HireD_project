import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { OrderTrendsGraph } from '../Components/OrderTrendsGraph'
import { OrderAnalyticsKpiCards } from '../Components/OrderAnalyticsKpiCards'
import type { OrderAnalyticsSummary } from '@/Features/Orders/Types'

function renderComponent() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <OrderTrendsGraph />
    </QueryClientProvider>
  )
}

describe('OrderTrendsGraph & OrderAnalyticsKpiCards (Recharts Royal Violet Theme)', () => {
  beforeEach(() => {
    // Reset any state if needed
  })

  it('renders the header bar, badge, and all 4 timeframe options', async () => {
    renderComponent()

    expect(screen.getByText(/Order Intake & Fulfillment Trends/i)).toBeInTheDocument()
    expect(screen.getByText(/Live Fleet Analytics/i)).toBeInTheDocument()

    // 4 timeframe tabs
    expect(screen.getByRole('button', { name: /^Day$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Week$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Month$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Year$/i })).toBeInTheDocument()
  })

  it('displays the 4 embedded KPI summary cards for the default WEEK timeframe', async () => {
    renderComponent()

    // Wait for the query to resolve and display mock values
    expect(await screen.findByText('Pending Orders')).toBeInTheDocument()
    expect(screen.getByText('Confirmed Orders')).toBeInTheDocument()
    expect(screen.getByText('Completed Orders')).toBeInTheDocument()
    expect(screen.getByText('Fulfillment Rate')).toBeInTheDocument()

    // Assert key values from WEEK mock data (Fri peak, etc.)
    await waitFor(() => {
      expect(screen.getByText(/Peak: Friday/i)).toBeInTheDocument()
    })
  })

  it('allows switching timeframe to Day, Month, and Year and triggers state transition', async () => {
    const user = userEvent.setup()
    renderComponent()

    await screen.findByText('Pending Orders')

    // Switch to Month
    const monthBtn = screen.getByRole('button', { name: /^Month$/i })
    await user.click(monthBtn)

    await waitFor(() => {
      expect(screen.getByText(/Peak: Week 4/i)).toBeInTheDocument()
    })

    // Switch to Year
    const yearBtn = screen.getByRole('button', { name: /^Year$/i })
    await user.click(yearBtn)

    await waitFor(() => {
      expect(screen.getByText(/Peak: October/i)).toBeInTheDocument()
    })

    // Switch to Day
    const dayBtn = screen.getByRole('button', { name: /^Day$/i })
    await user.click(dayBtn)

    await waitFor(() => {
      expect(screen.getByText(/14:00 \(Peak Shift\)/i)).toBeInTheDocument()
    })
  })

  it('renders standalone OrderAnalyticsKpiCards accurately with mock summary', () => {
    const mockSummary: OrderAnalyticsSummary = {
      totalOrders: 100,
      pendingOrders: 15,
      confirmedOrders: 35,
      completedOrders: 50,
      fulfillmentRate: 50.0,
      trendPercentage: 12.5,
      peakPeriod: {
        label: 'Wednesday',
        count: 42,
      },
    }

    render(<OrderAnalyticsKpiCards summary={mockSummary} isLoading={false} />)

    expect(screen.getByText('15')).toBeInTheDocument()
    expect(screen.getByText('35')).toBeInTheDocument()
    expect(screen.getByText('50')).toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(screen.getByText(/Peak: Wednesday/i)).toBeInTheDocument()
    expect(screen.getByText(/↑ \+12.5% volume surge/i)).toBeInTheDocument()
  })

  it('renders redesigned fetch error UI with themed alert styling and retry action on network failure', async () => {
    const { server } = await import('@/Test/Setup')
    const { http, HttpResponse } = await import('msw')

    server.use(
      http.get('/api/v1/admin/orders/analytics', () => {
        return HttpResponse.json(
          { status: 'error', message: 'Failed to fetch analytics' },
          { status: 500 }
        )
      })
    )

    renderComponent()

    // Expect the redesigned error state card to be displayed
    const errorContainer = await screen.findByTestId('order-analytics-error-state')
    expect(errorContainer).toBeInTheDocument()

    // Assert on badge and error messaging
    expect(screen.getByText(/Telemetry Sync Roadblock/i)).toBeInTheDocument()
    expect(screen.getByText(/Unable to Load Order Trend Curves/i)).toBeInTheDocument()
    expect(screen.getByText(/An unexpected roadblock occurred/i)).toBeInTheDocument()

    // Assert themed retry button
    const retryBtn = screen.getByRole('button', { name: /Retry Analytics/i })
    expect(retryBtn).toBeInTheDocument()

    // Assert KPI cards show unavailable state
    expect(screen.getAllByText('Sync Error').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0)
  })
})
