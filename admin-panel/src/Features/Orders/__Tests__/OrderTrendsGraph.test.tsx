import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { OrderTrendsGraph } from '../Components/OrderTrendsGraph'
import { OrderAnalyticsKpiCards } from '../Components/OrderAnalyticsKpiCards'
import type { OrderAnalyticsSummary } from '@/Features/Orders/Types'

function renderComponent(props?: React.ComponentProps<typeof OrderTrendsGraph>) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <OrderTrendsGraph {...props} />
    </QueryClientProvider>
  )
}

describe('OrderTrendsGraph & OrderAnalyticsKpiCards (Recharts Royal Violet Theme)', () => {
  beforeEach(() => {
    // Reset any state if needed
  })

  it('renders the header bar and all 4 timeframe options', async () => {
    renderComponent()

    expect(screen.getByText(/Order Intake & Fulfillment Trends/i)).toBeInTheDocument()
    expect(screen.queryByText(/Live Fleet Analytics/i)).not.toBeInTheDocument()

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
    expect(screen.queryByText(/volume surge/i)).not.toBeInTheDocument()
    expect(screen.getByText('Ready for driver')).toBeInTheDocument()
  })

  it('renders standard fetch error UI with alert indicator and retry action on network failure', async () => {
    const { server } = await import('@/Test/Setup')
    const { http, HttpResponse } = await import('msw')

    server.use(
      http.get('/api/v1/staff/orders/analytics', () => {
        return HttpResponse.json(
          { status: 'error', message: 'Failed to fetch analytics' },
          { status: 500 }
        )
      })
    )

    renderComponent()

    // Expect the standard error state card to be displayed
    const errorContainer = await screen.findByTestId('order-analytics-error-state')
    expect(errorContainer).toBeInTheDocument()

    // Assert clean, standard error messaging
    expect(screen.getByText(/Unable to load order trends/i)).toBeInTheDocument()
    expect(screen.getByText(/An error occurred while fetching order analytics data/i)).toBeInTheDocument()

    // Assert retry button
    const retryBtn = screen.getByRole('button', { name: /Retry/i })
    expect(retryBtn).toBeInTheDocument()

    // Assert KPI cards show unavailable state
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThan(0)
  })

  it('forwards companyId and date range filter parameters to the analytics API', async () => {
    const { server } = await import('@/Test/Setup')
    const { http, HttpResponse } = await import('msw')

    let capturedUrl: URL | null = null
    server.use(
      http.get('/api/v1/staff/orders/analytics', ({ request }) => {
        capturedUrl = new URL(request.url)
        return HttpResponse.json({
          status: 'success',
          data: {
            timeframe: 'WEEK',
            summary: {
              totalOrders: 10,
              pendingOrders: 2,
              confirmedOrders: 3,
              completedOrders: 5,
              fulfillmentRate: 62.5,
              trendPercentage: 5.0,
              peakPeriod: { label: 'Tue', count: 4 },
            },
            points: [],
          },
        })
      })
    )

    renderComponent({
      companyId: '16c96d5a-50b6-4e29-b49e-aea2fdde0732',
      startDate: '2026-10-20T00:00:00.000Z',
      endDate: '2026-10-26T23:59:59.000Z',
    })

    await waitFor(() => {
      expect(capturedUrl).not.toBeNull()
      expect(capturedUrl?.searchParams.get('companyId')).toBe('16c96d5a-50b6-4e29-b49e-aea2fdde0732')
      expect(capturedUrl?.searchParams.get('timeframe')).toBe('WEEK')
      expect(capturedUrl?.searchParams.get('startDate')).toBe('2026-10-20T00:00:00.000Z')
      expect(capturedUrl?.searchParams.get('endDate')).toBe('2026-10-26T23:59:59.000Z')
    })
  })
})
