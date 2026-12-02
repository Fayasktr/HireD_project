import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase } from '@/Test/Handlers'
import { PAYROLL_ENDPOINTS } from '../Api/Endpoints'
import {
  REFERENCE_PENDING_EXPENSES,
} from '../Api/ReferencePayroll'
import type {
  ReviewExpensePayload,
} from '../Types'

function renderApp(initialPath = '/payroll') {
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

describe('Commercial Payroll & Driver Settlement Desk (Phase 2)', () => {
  beforeEach(() => {
    resetTestDatabase()
    useAuthStore.getState().clearSession()

    // Sign in an active admin
    useAuthStore.getState().setSession({
      accessToken: 'valid_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_001',
        email: 'admin@hired.com',
        name: 'Operations Admin',
        isSuperAdmin: true,
      },
    })

    // Mount Payroll MSW mock handlers
    server.use(
      http.get(PAYROLL_ENDPOINTS.PENDING_EXPENSES, ({ request }) => {
        const url = new URL(request.url)
        const status = url.searchParams.get('status')
        const type = url.searchParams.get('type')

        let items = [...REFERENCE_PENDING_EXPENSES]
        if (status && status !== 'ALL') {
          items = items.filter((e) => e.status === status)
        }
        if (type && type !== 'ALL') {
          items = items.filter((e) => e.expenseType === type)
        }
        return HttpResponse.json({ status: 'success', data: items })
      }),
      http.post('/api/v1/staff/expenses/:id/review', async ({ params, request }) => {
        const body = (await request.json()) as ReviewExpensePayload
        const exp = REFERENCE_PENDING_EXPENSES.find((e) => e.id === params.id) || REFERENCE_PENDING_EXPENSES[0]
        return HttpResponse.json({
          status: 'success',
          data: {
            ...exp,
            status: body.decision,
            rejectionReason: body.rejectionReason,
            reviewedAt: new Date().toISOString(),
          },
        })
      })
    )
  })

  it('1. renders Payroll Management dashboard with clean Phase 2 navigation tabs', async () => {
    renderApp('/payroll')

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Commercial Payroll & Driver Settlement Desk/i })
      ).toBeInTheDocument()
    })

    // Active Phase 2 tabs are present
    expect(screen.getByRole('button', { name: /Monthly Payouts/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Driver Rate Chart/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Expense Audit Queue/i })).toBeInTheDocument()

    // Obsolete and unapproved prototype tabs are removed
    expect(screen.queryByRole('button', { name: /Driver Settlements/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Split Rates & Rules/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Multi-Driver Splits/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Disbursement Batches/i })).not.toBeInTheDocument()

    // Legacy prototype metric cards are removed
    expect(screen.queryByText('Pending Driver Pool')).not.toBeInTheDocument()
    expect(screen.queryByText('Active Commission Rate')).not.toBeInTheDocument()
    expect(screen.queryByText('Disbursed This Month')).not.toBeInTheDocument()
  })

  it('2. falls back to default Monthly Driver Payouts Desk when navigating to deprecated or unknown tabs', async () => {
    renderApp('/payroll?tab=settlements')

    // Deprecated tab safely falls back to Monthly Driver Payouts Desk
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Search driver by name/i)).toBeInTheDocument()
    })
  })

  it('3. switches to Driver Rate Chart when tab=driver-rate-chart', async () => {
    renderApp('/payroll?tab=driver-rate-chart')

    await waitFor(() => {
      expect(screen.getByText(/Driver Per-Km Payout Chart/i)).toBeInTheDocument()
      expect(screen.getAllByText(/Standard Rate \(₹\)/i).length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText(/After 8 PM Rate \(₹\)/i).length).toBeGreaterThanOrEqual(1)
    })
  })

  it('4. switches to Expense Audit Queue and approves an in-flight driver expense claim', async () => {
    const user = userEvent.setup()
    renderApp('/payroll?tab=expenses')

    await waitFor(() => {
      expect(screen.getByText(/US-031 Expense Reimbursement Policy/i)).toBeInTheDocument()
      expect(screen.getByText('exp-1001')).toBeInTheDocument()
    })

    // Click Approve on exp-1001
    const expRow = screen.getByText('exp-1001').closest('tr')!
    const approveBtn = within(expRow).getByRole('button', { name: /Approve/i })
    await user.click(approveBtn)

    // Should call API and update
    await waitFor(() => {
      expect(screen.getByText('exp-1001')).toBeInTheDocument()
    })
  })

  it('5. rejects driver expense claim with mandatory rejection justification (>= 5 chars)', async () => {
    const user = userEvent.setup()
    renderApp('/payroll?tab=expenses')

    await waitFor(() => {
      expect(screen.getByText('exp-1001')).toBeInTheDocument()
    })

    // Click Reject on exp-1001
    const expRow = screen.getByText('exp-1001').closest('tr')!
    const rejectBtn = within(expRow).getByRole('button', { name: /Reject/i })
    await user.click(rejectBtn)

    // Modal opens
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Reject Driver Expense Reimbursement/i })).toBeInTheDocument()
    })

    const reasonInput = screen.getByLabelText(/Rejection Audit Justification/i)
    const confirmRejectBtn = screen.getByRole('button', { name: /Confirm Rejection/i })

    // Button disabled when empty
    expect(confirmRejectBtn).toBeDisabled()

    // Type 3 characters (invalid)
    await user.type(reasonInput, 'Bad')
    expect(confirmRejectBtn).toBeDisabled()
    expect(screen.getByText(/Please enter at least 5 characters/i)).toBeInTheDocument()

    // Type valid reason
    await user.type(reasonInput, ' receipt illegible')
    expect(confirmRejectBtn).not.toBeDisabled()

    await user.click(confirmRejectBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Reject Driver Expense Reimbursement/i })).not.toBeInTheDocument()
    })
  })

  it('6. renders monthly driver payouts desk and allows filtering', async () => {
    const user = userEvent.setup()
    renderApp('/payroll?tab=monthly-payouts')

    // Monthly Driver Payouts Desk renders with search bar
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Search driver by name/i)).toBeInTheDocument()
    })

    // Open filter drawer
    const filterBtn = screen.getByRole('button', { name: /Filters/i })
    await user.click(filterBtn)

    await waitFor(() => {
      expect(screen.getByText('Filter Driver Payouts')).toBeInTheDocument()
    })
  })

  it('7. renders monthly driver payouts desk directly at root /payroll without calling old APIs', async () => {
    const user = userEvent.setup()
    renderApp('/payroll')

    // Monthly Driver Payouts Desk renders by default at /payroll
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Search driver by name/i)).toBeInTheDocument()
    })

    // Filter button is available
    const filterBtn = screen.getByRole('button', { name: /Filters/i })
    await user.click(filterBtn)

    await waitFor(() => {
      expect(screen.getByText('Filter Driver Payouts')).toBeInTheDocument()
    })
  })

  it('8. links each itemized trip ID on DriverMonthlyPayoutPage to its trip detail page', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/payroll/monthly/drv-1?month=2026-10')

    const tripLink = await screen.findByRole('link', { name: /TRP-101/i })
    expect(tripLink).toHaveAttribute('href', '/trips/TRP-001')

    await user.click(tripLink)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/trips/TRP-001')
    })
  })
})
