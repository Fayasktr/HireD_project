import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { DriverPayoutChartEditor } from '../Components/DriverPayoutChartEditor'
import { PAYROLL_ENDPOINTS } from '../Api/Endpoints'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { toast } from '@/Store/UseToastStore'

vi.mock('@/Store/UseToastStore', () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
}))

function renderComponent() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <DriverPayoutChartEditor />
    </QueryClientProvider>
  )
}

describe('DriverPayoutChartEditor', () => {
  const mockChart = {
    id: 'chart-uuid-1',
    name: 'Standard Driver Per-Km Chart',
    bands: [
      { id: 'b1', minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
      { id: 'b2', minDistanceKm: 10, maxDistanceKm: 15, standardRate: 250, afterEightRate: 350 },
      { id: 'b3', minDistanceKm: 15, maxDistanceKm: null, standardRate: 350, afterEightRate: 450 },
    ],
  }

  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      admin: {
        id: 'admin-1',
        name: 'Super Administrator',
        email: 'super@hired.com',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
      },
      status: 'authenticated',
    })

    server.use(
      http.get(PAYROLL_ENDPOINTS.DRIVER_PRICE_CHART, () => {
        return HttpResponse.json({ success: true, data: mockChart })
      }),
      http.put(PAYROLL_ENDPOINTS.DRIVER_PRICE_CHART, async () => {
        return HttpResponse.json({
          success: true,
          data: mockChart,
          isPendingApproval: false,
        })
      })
    )
  })

  it('renders driver payout distance bands and rates from API', async () => {
    renderComponent()

    await waitFor(() => {
      expect(screen.getByText(/Driver Per-Km Payout Chart/i)).toBeInTheDocument()
    })

    expect(screen.getByDisplayValue('Standard Driver Per-Km Chart')).toBeInTheDocument()
    expect(screen.getByText(/0 – 10 km/i)).toBeInTheDocument()
    expect(screen.getByText(/10 – 15 km/i)).toBeInTheDocument()
    expect(screen.getByText(/15 km and above/i)).toBeInTheDocument()
  })

  it('sets up the first chart using rates entered by the admin', async () => {
    const user = userEvent.setup()
    const saveChart = vi.fn()
    let chart: typeof mockChart | null = null
    server.use(
      http.get(PAYROLL_ENDPOINTS.DRIVER_PRICE_CHART, () =>
        HttpResponse.json({ success: true, data: chart })
      ),
      http.put(PAYROLL_ENDPOINTS.DRIVER_PRICE_CHART, async ({ request }) => {
        saveChart(await request.json())
        chart = mockChart
        return HttpResponse.json({ success: true, data: { chart } })
      })
    )
    renderComponent()

    expect(await screen.findByText(/No active driver payout chart/i)).toBeInTheDocument()
    const save = screen.getByRole('button', { name: /Save Driver Payout Chart/i })
    await user.click(save)
    expect(screen.getByText(/Enter a standard rate greater than zero/i)).toBeInTheDocument()
    expect(saveChart).not.toHaveBeenCalled()

    const standardRates = screen.getAllByLabelText(/Standard Rate/)
    const nightRates = screen.getAllByLabelText(/After 8 PM Rate/)
    const bands = mockChart.bands.map(({ minDistanceKm, maxDistanceKm, standardRate, afterEightRate }) => ({
      minDistanceKm, maxDistanceKm, standardRate, afterEightRate,
    }))
    for (const [index, band] of bands.entries()) {
      expect(standardRates[index]).toHaveValue(null)
      expect(nightRates[index]).toHaveValue(null)
      await user.type(standardRates[index], String(band.standardRate))
      await user.type(nightRates[index], String(band.afterEightRate))
    }
    await user.click(save)

    await waitFor(() => expect(saveChart).toHaveBeenCalledWith({ name: mockChart.name, bands }))
    await waitFor(() => expect(screen.queryByText(/No active driver payout chart/i)).not.toBeInTheDocument())
  })

  it('displays Direct Execution Privileges notice for SUPER_ADMIN / ADMIN', async () => {
    renderComponent()

    await waitFor(() => {
      expect(screen.getByText(/Direct Execution Privileges/i)).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /Save Driver Payout Chart/i })).toBeInTheDocument()
  })

  it('displays Maker-Checker Approval notice for HR role', async () => {
    useAuthStore.setState({
      admin: {
        id: 'hr-1',
        name: 'HR Manager',
        email: 'hr@hired.com',
        role: 'HR',
        isSuperAdmin: false,
      },
      status: 'authenticated',
    })

    renderComponent()

    await waitFor(() => {
      expect(screen.getByText(/Maker-Checker Approval Required/i)).toBeInTheDocument()
    })
    expect(screen.getByRole('button', { name: /Submit for Admin Approval/i })).toBeInTheDocument()
  })

  it('adds a new distance band dynamically', async () => {
    const user = userEvent.setup()
    renderComponent()

    await waitFor(() => {
      expect(screen.getByText(/15 km and above/i)).toBeInTheDocument()
    })

    const addBtn = screen.getByRole('button', { name: /Add Band/i })
    await user.click(addBtn)

    await waitFor(() => {
      expect(screen.getByText(/4 Bands Configured/i)).toBeInTheDocument()
    })
  })

  it('submits update and notifies user for direct approver', async () => {
    const user = userEvent.setup()
    renderComponent()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Save Driver Payout Chart/i })).toBeInTheDocument()
    })

    const saveBtn = screen.getByRole('button', { name: /Save Driver Payout Chart/i })
    await user.click(saveBtn)

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith('Driver payout chart updated successfully')
    })
  })

  it('submits approval request and triggers toast for HR/Accounts role', async () => {
    useAuthStore.setState({
      admin: {
        id: 'accounts-1',
        name: 'Accounts Executive',
        email: 'accounts@hired.com',
        role: 'ACCOUNTS',
        isSuperAdmin: false,
      },
      status: 'authenticated',
    })

    server.use(
      http.put(PAYROLL_ENDPOINTS.DRIVER_PRICE_CHART, async () => {
        return HttpResponse.json({
          success: true,
          data: { ...mockChart, isPendingApproval: true },
          isPendingApproval: true,
        })
      })
    )

    const user = userEvent.setup()
    renderComponent()

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Submit for Admin Approval/i })).toBeInTheDocument()
    })

    const submitBtn = screen.getByRole('button', { name: /Submit for Admin Approval/i })
    await user.click(submitBtn)

    await waitFor(() => {
      expect(toast.info).toHaveBeenCalledWith('Submitted for Admin approval')
    })
  })
})
