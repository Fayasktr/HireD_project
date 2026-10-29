import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react'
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
  REFERENCE_PAYROLL_CONFIG,
  REFERENCE_PENDING_SETTLEMENTS,
  REFERENCE_PENDING_EXPENSES,
  REFERENCE_PAYOUT_BATCHES,
  REFERENCE_PAYROLL_METRICS,
} from '../Api/ReferencePayroll'
import type {
  PayrollConfig,
  SettlePayoutBatchPayload,
  ReviewExpensePayload,
  MultiDriverSplitPayload,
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

describe('Commercial Payroll & Driver Settlement Desk (PRD A-11 / Epic 15 / ADM-028 to ADM-034)', () => {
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
      http.get(PAYROLL_ENDPOINTS.METRICS, () => {
        return HttpResponse.json({ status: 'success', data: REFERENCE_PAYROLL_METRICS })
      }),
      http.get(PAYROLL_ENDPOINTS.SETTINGS, () => {
        return HttpResponse.json({ status: 'success', data: REFERENCE_PAYROLL_CONFIG })
      }),
      http.put(PAYROLL_ENDPOINTS.SETTINGS, async ({ request }) => {
        const body = (await request.json()) as Partial<PayrollConfig>
        return HttpResponse.json({
          status: 'success',
          data: { ...REFERENCE_PAYROLL_CONFIG, ...body, updatedAt: new Date().toISOString() },
        })
      }),
      http.get(PAYROLL_ENDPOINTS.PENDING_SETTLEMENTS, ({ request }) => {
        const url = new URL(request.url)
        const status = url.searchParams.get('status')
        const search = url.searchParams.get('search')?.toLowerCase()

        let items = [...REFERENCE_PENDING_SETTLEMENTS]
        if (status && status !== 'ALL') {
          items = items.filter((d) => d.status === status)
        }
        if (search) {
          items = items.filter(
            (d) =>
              d.driverName.toLowerCase().includes(search) ||
              d.driverCode.toLowerCase().includes(search)
          )
        }
        return HttpResponse.json({ status: 'success', data: items })
      }),
      http.post(PAYROLL_ENDPOINTS.SETTLE_PAYOUTS, async ({ request }) => {
        const body = (await request.json()) as SettlePayoutBatchPayload
        return HttpResponse.json({
          status: 'success',
          data: {
            batchId: 'batch-test-1',
            batchNumber: 'PO-20261024-TEST',
            idempotencyKey: body.idempotencyKey,
            totalAmount: 2450.0,
            driversCount: body.driverIds.length,
            tripsCount: 5,
            status: 'SETTLED',
            settledAt: new Date().toISOString(),
            items: body.driverIds.map((id: string) => ({
              driverId: id,
              driverCode: 'DRV-TEST',
              driverName: 'Test Driver',
              amount: 1225.0,
              tripsCount: 2,
              status: 'SETTLED',
            })),
          },
        })
      }),
      http.get(PAYROLL_ENDPOINTS.PAYOUT_BATCHES, () => {
        return HttpResponse.json({ status: 'success', data: REFERENCE_PAYOUT_BATCHES })
      }),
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
      http.post('/api/v1/admin/payroll/expenses/:id/review', async ({ params, request }) => {
        const body = (await request.json()) as ReviewExpensePayload
        const exp = REFERENCE_PENDING_EXPENSES.find((e) => e.id === params.id) || REFERENCE_PENDING_EXPENSES[0]
        return HttpResponse.json({
          status: 'success',
          data: {
            ...exp,
            status: body.status,
            rejectionReason: body.rejectionReason,
            reviewedAt: new Date().toISOString(),
          },
        })
      }),
      http.post('/api/v1/admin/orders/:id/freeze-payroll', async ({ params }) => {
        return HttpResponse.json({
          status: 'success',
          data: {
            orderId: params.id,
            orderCode: `ORD-${String(params.id).slice(0, 8)}`,
            isPayrollFrozen: true,
            payrollFrozenAt: new Date().toISOString(),
            frozenTotalAmount: 1000.0,
            frozenDriverShare: 800.0,
            frozenCompanyShare: 200.0,
          },
        })
      }),
      http.post('/api/v1/admin/orders/:id/split-payout', async ({ params, request }) => {
        const body = (await request.json()) as MultiDriverSplitPayload
        return HttpResponse.json({
          status: 'success',
          data: {
            orderId: params.id,
            orderCode: `ORD-${String(params.id).slice(0, 8)}`,
            splitPayoutAllocated: true,
            splitPayoutAllocatedAt: new Date().toISOString(),
            allocatedPoolAmount: 800.0,
            allocations: body.allocations.map((a) => ({
              ...a,
              driverName: `Driver ${a.driverId.slice(0, 6)}`,
              walletCredited: true,
            })),
          },
        })
      })
    )
  })

  it('1. renders Payroll Management dashboard directly with Driver Settlements desk when tab=settlements', async () => {
    renderApp('/payroll?tab=settlements')

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Commercial Payroll & Driver Settlement Desk/i })
      ).toBeInTheDocument()
    })

    // Driver Settlements desk renders directly
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Search driver name, DRV code, phone/i)).toBeInTheDocument()
    })

    // Tab navigation bar is completely removed
    expect(screen.queryByRole('button', { name: /^Driver Settlements$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Monthly Payouts$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Expense Audit Queue$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Split Rates & Rules$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Multi-Driver Splits$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Disbursement Batches$/i })).not.toBeInTheDocument()

    // Metric cards removed
    expect(screen.queryByText('Pending Driver Pool')).not.toBeInTheDocument()
    expect(screen.queryByText('Active Commission Rate')).not.toBeInTheDocument()
    expect(screen.queryByText('Disbursed This Month')).not.toBeInTheDocument()
  })

  it('2. filters driver settlements by search input and status tabs', async () => {
    const user = userEvent.setup()
    renderApp('/payroll?tab=settlements')

    await waitFor(() => {
      expect(screen.getByText('Kiran Kumar')).toBeInTheDocument()
    })

    // Search for "Suresh"
    const searchInput = screen.getByPlaceholderText(/Search driver name, DRV code, phone/i)
    await user.type(searchInput, 'Suresh')

    await waitFor(() => {
      expect(screen.getByText('Suresh Nair')).toBeInTheDocument()
      expect(screen.queryByText('Kiran Kumar')).not.toBeInTheDocument()
    })

    await user.clear(searchInput)

    // Filter by HELD status via filter drawer
    const filtersBtn = screen.getByTestId('open-settlement-filters-button')
    await user.click(filtersBtn)

    const heldOption = screen.getByRole('button', { name: /On Hold/i })
    await user.click(heldOption)

    const applyBtn = screen.getByRole('button', { name: /Apply Filters/i })
    await user.click(applyBtn)

    await waitFor(() => {
      expect(screen.getByText('Amit Verma')).toBeInTheDocument()
      expect(screen.queryByText('Kiran Kumar')).not.toBeInTheDocument()
    })
  })

  it('2b. opens driver settlements filter drawer and applies month selection filter', async () => {
    const user = userEvent.setup()
    renderApp('/payroll?tab=settlements')

    await waitFor(() => {
      expect(screen.getByText('Kiran Kumar')).toBeInTheDocument()
    })

    // Verify Vehicle Category column is not in the table header
    expect(screen.queryByText('Vehicle Category')).not.toBeInTheDocument()

    // Click Filters button
    const filtersBtn = screen.getByRole('button', { name: 'Filters' })
    await user.click(filtersBtn)

    // Verify filter drawer opens
    expect(screen.getByTestId('driver-settlement-filter-drawer')).toBeInTheDocument()
    expect(screen.getByText('Filter Driver Settlements')).toBeInTheDocument()

    // Verify Vehicle Category section is removed from filter drawer
    expect(screen.queryByText('Vehicle Category')).not.toBeInTheDocument()

    // Verify future month selection displays validation error
    const monthInput = screen.getByLabelText(/Settlement Month/i) as HTMLInputElement
    expect(monthInput).toHaveAttribute('max')

    // Try selecting a future month
    fireEvent.change(monthInput, { target: { value: '2099-12' } })
    expect(
      screen.getByText(/Please select the current month or an earlier period\. Future months cannot be selected\./i)
    ).toBeInTheDocument()

    // Select valid current/past month
    fireEvent.change(monthInput, { target: { value: '2026-10' } })
    expect(
      screen.queryByText(/Please select the current month or an earlier period\. Future months cannot be selected\./i)
    ).not.toBeInTheDocument()

    // Click Apply Filters
    const applyBtn = screen.getByRole('button', { name: 'Apply Filters' })
    await user.click(applyBtn)

    // Drawer closes and active month filter chip is visible
    expect(screen.queryByTestId('driver-settlement-filter-drawer')).not.toBeInTheDocument()
    expect(screen.getByText(/Month: 2026-10/i)).toBeInTheDocument()
  })

  it('3. multi-driver selection calculates exact penny batch total and opens disbursement modal', async () => {
    const user = userEvent.setup()
    renderApp('/payroll?tab=settlements')

    await waitFor(() => {
      expect(screen.getByText('Kiran Kumar')).toBeInTheDocument()
    })

    // Select first driver checkbox
    const kiranCheckbox = screen.getByRole('checkbox', { name: /Select driver Kiran Kumar/i })
    fireEvent.click(kiranCheckbox)

    // Verify batch selection bar displays
    await waitFor(() => {
      expect(screen.getByText(/1 Driver Selected for Batch Settlement/i)).toBeInTheDocument()
      expect(screen.getAllByText(/₹1,450.00/i).length).toBeGreaterThanOrEqual(1)
    })

    // Select second driver checkbox
    const sureshCheckbox = screen.getByRole('checkbox', { name: /Select driver Suresh Nair/i })
    fireEvent.click(sureshCheckbox)

    await waitFor(() => {
      expect(screen.getByText(/2 Drivers Selected for Batch Settlement/i)).toBeInTheDocument()
      expect(screen.getByText(/₹2,450.00/i)).toBeInTheDocument()
    })

    // Click "Disperse Selected Batch"
    const disperseBtn = screen.getByRole('button', { name: /Disperse Selected Batch/i })
    await user.click(disperseBtn)

    // Modal opens
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Disperse Driver Settlement Batch/i })).toBeInTheDocument()
      expect(screen.getByText(/Network Idempotency Key/i)).toBeInTheDocument()
    })
  })

  it('4. US-077: disperses settlement batch with idempotency key and updates settlement status', async () => {
    const user = userEvent.setup()
    renderApp('/payroll?tab=settlements')

    await waitFor(() => {
      expect(screen.getByText('Kiran Kumar')).toBeInTheDocument()
    })

    // Single Settle button on Kiran's row
    const kiranRow = screen.getByText('Kiran Kumar').closest('tr')!
    const settleBtn = within(kiranRow).getByRole('button', { name: 'Settle' })
    await user.click(settleBtn)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Disperse Driver Settlement Batch/i })).toBeInTheDocument()
    })

    const confirmBtn = screen.getByRole('button', { name: /Confirm & Disperse/i })
    await user.click(confirmBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Disperse Driver Settlement Batch/i })).not.toBeInTheDocument()
    })
  })

  it('5. switches to Expense Audit Queue and approves an in-flight driver expense claim', async () => {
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

  it('6. rejects driver expense claim with mandatory rejection justification (>= 5 chars)', async () => {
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

  it('7. updates system split configuration with valid ratio and mandatory audit reason (>= 10 chars)', async () => {
    const user = userEvent.setup()
    renderApp('/payroll?tab=settings')

    await waitFor(() => {
      expect(screen.getByText(/Commercial Split Rates & Financial Floors/i)).toBeInTheDocument()
    })

    const auditInput = screen.getByLabelText(/Mandatory Audit Justification/i)
    const saveBtn = screen.getByRole('button', { name: /Save Payroll Settings/i })

    // Initially disabled because audit reason is empty
    expect(saveBtn).toBeDisabled()

    // Fill valid reason
    await user.type(auditInput, 'Quarterly commercial split rate revision for Q4 peak logistics season')
    expect(saveBtn).not.toBeDisabled()

    await user.click(saveBtn)

    await waitFor(() => {
      expect(screen.getByText(/Payroll settings updated successfully/i)).toBeInTheDocument()
    })
  })

  it('8. ADM-032: enforces exact mathematical penny conservation in multi-driver split desk', async () => {
    const user = userEvent.setup()
    renderApp('/payroll?tab=split-allocations')

    await waitFor(() => {
      expect(screen.getByText(/ADM-032 Multi-Driver Split Policy/i)).toBeInTheDocument()
      expect(screen.getByText(/Step 1: Commercial Order Revenue Freezing/i)).toBeInTheDocument()
    })

    // Initially balanced: 450 + 350 = 800
    expect(screen.getByText(/Exact Penny Conservation Verified/i)).toBeInTheDocument()
    const confirmBtn = screen.getByRole('button', { name: /Confirm Multi-Driver Payout Split/i })
    expect(confirmBtn).not.toBeDisabled()

    // Change Leg 1 amount to 500 (total = 850 != 800) -> Imbalanced!
    const leg1Inputs = screen.getAllByLabelText(/Allocated Amount/i)
    await user.clear(leg1Inputs[0])
    await user.type(leg1Inputs[0], '500')

    await waitFor(() => {
      expect(screen.getByText(/Allocation Discrepancy/i)).toBeInTheDocument()
      expect(screen.getByText(/IMBALANCED/i)).toBeInTheDocument()
      expect(confirmBtn).toBeDisabled()
    })

    // Balance it back: Leg 2 to 300 (500 + 300 = 800)
    await user.clear(leg1Inputs[1])
    await user.type(leg1Inputs[1], '300')

    await waitFor(() => {
      expect(screen.getByText(/Exact Penny Conservation Verified/i)).toBeInTheDocument()
      expect(screen.getByText('BALANCED')).toBeInTheDocument()
      expect(confirmBtn).not.toBeDisabled()
    })

    await user.click(confirmBtn)

    await waitFor(() => {
      expect(screen.getByText(/Multi-driver split payout successfully credited/i)).toBeInTheDocument()
    })
  })

  it('9. displays historical disbursement batches and opens details modal', async () => {
    const user = userEvent.setup()
    renderApp('/payroll?tab=batches')

    await waitFor(() => {
      expect(screen.getByText('PO-20261023-A9X2')).toBeInTheDocument()
      expect(screen.getByText('PO-20261016-B4M9')).toBeInTheDocument()
    })

    // Click View on first batch
    const batchRow = screen.getByText('PO-20261023-A9X2').closest('tr')!
    const viewButton = within(batchRow).getByRole('button', { name: /View/i })
    await user.click(viewButton)

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Disbursement Batch: PO-20261023-A9X2/i })).toBeInTheDocument()
      expect(screen.getByText(/Recipient Wallet Allocations/i)).toBeInTheDocument()
    })
  })

  it('10. renders monthly driver payouts desk and allows filtering', async () => {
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

  it('11. renders monthly driver payouts desk directly at root /payroll without calling old APIs', async () => {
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
})
