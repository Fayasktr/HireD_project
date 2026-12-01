import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase, setActiveTestAdmin } from '@/Test/Handlers'
import { server } from '@/Test/Setup'
import { http, HttpResponse } from 'msw'
import { OrderStatusBadge } from '@/Features/Orders/Components/OrderStatusBadge'
import { OrderCardActions } from '@/Features/Orders/Components/OrderCardActions'
import { AcceptOrderModal } from '@/Features/Orders/Components/AcceptOrderModal'
import { RejectOrderModal } from '@/Features/Orders/Components/RejectOrderModal'
import type { Order } from '@/Features/Orders/Types'

function renderApp(initialPath = '/companies') {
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

describe('Workstream 3: Client Per-Km Price Charts & Revolving Credit Limits (FR-1001 to FR-1010)', () => {
  beforeEach(() => {
    resetTestDatabase()
    useAuthStore.getState().clearSession()

    // Sign in active Admin by default
    useAuthStore.getState().setSession({
      accessToken: 'valid_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_001',
        email: 'admin@hired.com',
        name: 'Operations Admin',
        role: 'ADMIN',
        isSuperAdmin: false,
        canViewPrices: true,
      },
    })
    setActiveTestAdmin({
      id: 'adm_001',
      email: 'admin@hired.com',
      name: 'Operations Admin',
      fullName: 'Operations Admin',
      role: 'ADMIN',
      isActive: true,
      isSuperAdmin: false,
      createdAt: new Date().toISOString(),
    })
  })

  it('renders Global Client Price Chart modal from B2B Accounts page and displays continuous bands', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    // Find and click the Global Client Price Chart button in header
    const globalChartBtn = await screen.findByRole('button', { name: /Global Client Price Chart/i })
    expect(globalChartBtn).toBeInTheDocument()
    await user.click(globalChartBtn)

    // Modal should be open
    expect(await screen.findByRole('heading', { name: /Global Client Price Chart/i })).toBeInTheDocument()

    // Wait for price chart content to load
    const addBandBtn = await screen.findByRole('button', { name: /Add Band/i })
    expect(addBandBtn).toBeInTheDocument()

    // Check distance bands table headers
    expect(screen.getByText(/From \(km\)/i)).toBeInTheDocument()
    expect(screen.getByText(/To \(km\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Base Fare \(₹\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Rate\/km \(₹\)/i)).toBeInTheDocument()

    // Add a distance band
    await user.click(addBandBtn)

    // Check that save button is present
    const saveBtn = screen.getByRole('button', { name: /Save Changes/i })
    expect(saveBtn).toBeInTheDocument()
  })

  it('gracefully renders default continuous bands in modal when backend returns 404 (no active chart created yet)', async () => {
    server.use(
      http.get('/api/v1/staff/price-charts/client', () => {
        return HttpResponse.json(
          {
            success: false,
            statusCode: 404,
            error: { code: 'NOT_FOUND', message: 'No active price chart found' },
          },
          { status: 404 }
        )
      })
    )

    const user = userEvent.setup()
    renderApp('/companies')

    const globalChartBtn = await screen.findByRole('button', { name: /Global Client Price Chart/i })
    await user.click(globalChartBtn)

    // Modal should open without error alert
    expect(await screen.findByRole('heading', { name: /Global Client Price Chart/i })).toBeInTheDocument()
    expect(screen.queryByText(/Unable to load rate chart/i)).not.toBeInTheDocument()

    // Form inputs and Add Band button should be displayed with default bands
    expect(await screen.findByRole('button', { name: /Add Band/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Save Changes/i })).toBeInTheDocument()
  })

  it('renders Client Per-Km Rate Chart Card in Company Detail Drawer and opens override modal', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    // Wait for companies table to render and click View button for first company
    const viewButtons = await screen.findAllByRole('button', { name: /^View$/i })
    expect(viewButtons.length).toBeGreaterThan(0)
    await user.click(viewButtons[0])

    // Check Revolving Credit Status Card
    expect(await screen.findByText('Revolving Credit Status')).toBeInTheDocument()
    expect(screen.getAllByText('Credit Limit').length).toBeGreaterThan(0)
    expect(screen.getByText('Available Credit')).toBeInTheDocument()
    expect(screen.getByText('In-Flight Reserved')).toBeInTheDocument()

    // Click Adjust Limit button
    const adjustBtn = await screen.findByRole('button', { name: /Adjust Limit/i })
    await user.click(adjustBtn)

    // Modal should open
    expect(await screen.findByRole('heading', { name: /Revolving Credit Limit/i })).toBeInTheDocument()
    expect(await screen.findByText(/Current Revolving Position/i)).toBeInTheDocument()

    // Enter a new credit limit
    const limitInput = screen.getByLabelText(/New Revolving Credit Limit/i)
    expect(limitInput).toBeInTheDocument()
    await user.clear(limitInput)
    await user.type(limitInput, '150000')

    // Save adjustment
    const submitBtn = screen.getByRole('button', { name: /Update Limit/i })
    await user.click(submitBtn)

    // Modal should close on success
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Revolving Credit Limit/i })).not.toBeInTheDocument()
    })
  })

  it('renders Client Per-Km Rate Chart Card in Company Detail Drawer and opens override modal', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    const viewButtons = await screen.findAllByRole('button', { name: /^View$/i })
    await user.click(viewButtons[0])

    // Find Client Per-Km Rate Chart Card
    expect(await screen.findByText('Client Per-Km Rate Chart')).toBeInTheDocument()

    // Click Configure Rate Chart button
    const configBtn = await screen.findByRole('button', { name: /Configure Rate Chart/i })
    await user.click(configBtn)

    // Modal opens in Company Override mode
    expect(await screen.findByRole('heading', { name: /Metro Retail Pvt Ltd Rate Chart/i })).toBeInTheDocument()
    expect(await screen.findByText(/override the global default/i)).toBeInTheDocument()

    // Verify distance bands exist
    expect(screen.getByDisplayValue('22')).toBeInTheDocument()
    expect(screen.getByDisplayValue('18')).toBeInTheDocument()

    // Save company chart
    const saveBtn = screen.getByRole('button', { name: /Save Changes/i })
    await user.click(saveBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Metro Retail Pvt Ltd Rate Chart/i })).not.toBeInTheDocument()
    })
  })

  it('shows Dual-Control Maker-Checker notice when non-admin staff adjusts credit limit', async () => {
    const user = userEvent.setup()

    // Set non-admin ACCOUNTS role with required permissions to view companies
    useAuthStore.getState().setSession({
      accessToken: 'valid_accounts_token',
      expiresIn: 900,
      admin: {
        id: 'acc_001',
        email: 'accounts@hired.com',
        name: 'Finance Accounts',
        role: 'ACCOUNTS',
        isSuperAdmin: false,
        canViewPrices: true,
      },
    })
    setActiveTestAdmin({
      id: 'acc_001',
      email: 'accounts@hired.com',
      name: 'Finance Accounts',
      fullName: 'Finance Accounts',
      role: 'ACCOUNTS',
      isActive: true,
      isSuperAdmin: false,
      createdAt: new Date().toISOString(),
    })

    renderApp('/companies')

    const viewButtons = await screen.findAllByRole('button', { name: /^View$/i })
    await user.click(viewButtons[0])

    const adjustBtn = await screen.findByRole('button', { name: /Adjust Limit/i })
    await user.click(adjustBtn)

    // Notice should explain maker-checker dual-control
    expect(await screen.findByText(/Maker-Checker Approval Required/i)).toBeInTheDocument()

    // Submit button should indicate submission for approval
    const submitBtn = screen.getByRole('button', { name: /Submit for Approval/i })
    expect(submitBtn).toBeInTheDocument()

    await user.click(submitBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Revolving Credit Limit/i })).not.toBeInTheDocument()
    })
  })

  it('displays Waiting for Confirmation banner when a credit limit approval is pending', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'valid_accounts_token',
      expiresIn: 900,
      admin: {
        id: 'acc_001',
        email: 'accounts@hired.com',
        name: 'Finance Accounts',
        role: 'ACCOUNTS',
        isSuperAdmin: false,
        canViewPrices: true,
      },
    })

    server.use(
      http.get('/api/v1/staff/approvals', () =>
        HttpResponse.json({
          status: 'success',
          data: {
            items: [
              {
                id: 'apr_credit_01',
                requestType: 'COMPANY_CREDIT_LIMIT',
                targetType: 'COMPANY',
                targetId: 'cmp_001',
                requestedById: 'acc_001',
                reviewedById: null,
                status: 'PENDING',
                payloadJson: { creditLimit: 750000 },
                rejectionReason: null,
                reviewedAt: null,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
            page: 1,
            limit: 100,
            total: 1,
          },
        })
      )
    )

    renderApp('/companies/cmp_001')

    expect(await screen.findByText(/Waiting for Confirmation/i)).toBeInTheDocument()
    expect(screen.getByText(/Proposed credit limit:/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View in Approvals/i })).toHaveAttribute('href', '/approvals')
  })

  it('renders HELD_FOR_CREDIT_APPROVAL badge and actions correctly', () => {
    // 1. Badge rendering
    const { unmount } = render(
      <OrderStatusBadge status="HELD_FOR_CREDIT_APPROVAL" />
    )
    expect(screen.getByText('Held for Credit Approval')).toBeInTheDocument()
    unmount()

    // 2. Actions rendering for Credit Held order
    const mockOrder: Order = {
      id: 'ord_credit_held_01',
      orderCode: 'ORD-1001',
      companyId: 'cmp_001',
      companyName: 'Metro Retail Pvt Ltd',
      contactName: 'John Doe',
      contactPhone: '9876543210',
      source: 'B2B_PORTAL',
      pickupAddress: 'Whitefield, Bengaluru',
      pickupLatitude: 12.9716,
      pickupLongitude: 77.5946,
      dropAddress: 'Electronic City, Bengaluru',
      dropLatitude: 12.8452,
      dropLongitude: 77.6602,
      vehicleNeeded: 'SEDAN',
      goodsType: 'PARCEL',
      cargoWeightKg: 10,
      distanceKm: 28,
      etaMinutes: 45,
      scheduledDate: '2026-11-25',
      scheduledTime: '10:00',
      status: 'HELD_FOR_CREDIT_APPROVAL',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    render(
      <OrderCardActions
        order={mockOrder}
        onAcceptOrder={() => {}}
        onRejectOrder={() => {}}
        onDispatchOrder={() => {}}
        onReassignDriver={() => {}}
      />
    )

    // Verify Admin buttons for held order
    expect(screen.getByRole('button', { name: /Approve \(Credit Override\)/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Decline/i })).toBeInTheDocument()
  })

  it('routes HELD_FOR_CREDIT_APPROVAL approve and decline modals to credit-decision endpoint', async () => {
    const user = userEvent.setup()
    let capturedCreditDecision: Record<string, unknown> | null = null
    let acceptCalled = false
    let rejectCalled = false

    server.use(
      http.post('/api/v1/staff/orders/:id/accept', () => {
        acceptCalled = true
        return HttpResponse.json({ status: 'error', message: 'Should not call accept' }, { status: 400 })
      }),
      http.post('/api/v1/staff/orders/:id/reject', () => {
        rejectCalled = true
        return HttpResponse.json({ status: 'error', message: 'Should not call reject' }, { status: 400 })
      }),
      http.post('/api/v1/staff/orders/:id/credit-decision', async ({ request, params }) => {
        capturedCreditDecision = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          status: 'success',
          data: {
            id: params.id,
            code: 'ORD-1001',
            status: capturedCreditDecision.action === 'APPROVE' ? 'ACCEPTED' : 'REJECTED',
            isCreditHeld: false,
            creditHeldReason: null,
            decision: capturedCreditDecision.action,
            reason: capturedCreditDecision.reason,
            decidedByAdminId: 'admin-1',
          },
        })
      }),
    )

    const heldOrder: Order = {
      id: 'a9a5796b-f274-4194-aea7-388af4e7b94b',
      orderCode: 'ORD-1001',
      companyId: 'cmp_001',
      companyName: 'Metro Retail Pvt Ltd',
      contactName: 'John Doe',
      contactPhone: '9876543210',
      source: 'B2B_PORTAL',
      pickupAddress: 'Whitefield, Bengaluru',
      pickupLatitude: 12.9716,
      pickupLongitude: 77.5946,
      dropAddress: 'Electronic City, Bengaluru',
      dropLatitude: 12.8452,
      dropLongitude: 77.6602,
      vehicleNeeded: 'SEDAN',
      goodsType: 'PARCEL',
      cargoWeightKg: 10,
      distanceKm: 28,
      etaMinutes: 45,
      scheduledDate: '2026-11-25',
      scheduledTime: '10:00',
      amount: 1500,
      fare: 1500,
      status: 'HELD_FOR_CREDIT_APPROVAL',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    })

    const { unmount } = render(
      <QueryClientProvider client={queryClient}>
        <AcceptOrderModal order={heldOrder} isOpen={true} onClose={() => {}} />
      </QueryClientProvider>,
    )

    await user.type(
      screen.getByLabelText(/Credit Override Reason/i),
      'Director confirmed payment transfer',
    )
    await user.click(screen.getByRole('button', { name: /Approve Credit Override/i }))

    await waitFor(() => {
      expect(capturedCreditDecision).toEqual({
        action: 'APPROVE',
        reason: 'Director confirmed payment transfer',
        amount: 1500,
      })
    })
    expect(acceptCalled).toBe(false)
    unmount()

    capturedCreditDecision = null
    render(
      <QueryClientProvider client={queryClient}>
        <RejectOrderModal order={heldOrder} isOpen={true} onClose={() => {}} />
      </QueryClientProvider>,
    )

    await user.type(
      screen.getByLabelText(/Reason for Declining/i),
      'Credit exposure exceeds policy threshold',
    )
    await user.click(screen.getByRole('button', { name: /Decline Order/i }))

    await waitFor(() => {
      expect(capturedCreditDecision).toEqual({
        action: 'REJECT',
        reason: 'Credit exposure exceeds policy threshold',
      })
    })
    expect(rejectCalled).toBe(false)
  })

  it('records a PARTIAL_PAYMENT credit adjustment and views paginated Credit History with type filter', async () => {
    const user = userEvent.setup()
    let capturedAdjustmentBody: Record<string, unknown> | null = null
    let capturedHistoryUrl: string | null = null

    server.use(
      http.post('/api/v1/staff/companies/:id/credit/adjustments', async ({ request, params }) => {
        capturedAdjustmentBody = (await request.json()) as Record<string, unknown>
        return HttpResponse.json(
          {
            success: true,
            statusCode: 201,
            message: 'Credit adjustment applied successfully.',
            data: {
              companyId: params.id,
              credit: {
                creditLimit: 150000,
                usedCredit: 0,
                reservedCredit: 10000,
                availableCredit: 140000,
                isCreditExceeded: false,
              },
            },
          },
          { status: 201 }
        )
      }),
      http.get('/api/v1/staff/companies/:id/credit/history', ({ request, params }) => {
        capturedHistoryUrl = request.url
        const url = new URL(request.url)
        const type = url.searchParams.get('type')
        const items =
          type === 'PARTIAL_PAYMENT'
            ? [
                {
                  id: 'led_2',
                  companyId: params.id,
                  type: 'PARTIAL_PAYMENT',
                  amount: 25000,
                  previousLimit: 150000,
                  newLimit: 150000,
                  previousUsed: 25000,
                  newUsed: 0,
                  previousReserved: 10000,
                  newReserved: 10000,
                  referenceId: 'UTR-9988',
                  reason: 'NEFT partial settlement',
                  createdAt: '2026-11-26T10:15:00.000Z',
                },
              ]
            : [
                {
                  id: 'led_1',
                  companyId: params.id,
                  type: 'INITIAL_LIMIT',
                  amount: 150000,
                  previousLimit: 0,
                  newLimit: 150000,
                  previousUsed: 0,
                  newUsed: 0,
                  previousReserved: 0,
                  newReserved: 0,
                  referenceId: null,
                  reason: 'Initial onboarding credit limit',
                  createdAt: '2026-11-25T10:00:00.000Z',
                },
              ]
        return HttpResponse.json({
          success: true,
          statusCode: 200,
          data: {
            items,
            pagination: { page: 1, limit: 10, total: items.length, totalPages: 1 },
          },
        })
      })
    )

    renderApp('/companies')

    const viewButtons = await screen.findAllByRole('button', { name: /^View$/i })
    await user.click(viewButtons[0])

    // 1. Open Record Adjustment Modal
    const recordBtn = await screen.findByRole('button', { name: /Record Adjustment/i })
    await user.click(recordBtn)

    expect(await screen.findByRole('heading', { name: /Record Credit Adjustment/i })).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Amount \(INR\)/i), '25000')
    await user.type(screen.getByLabelText(/Reference ID/i), 'UTR-9988')
    await user.type(screen.getByLabelText(/Adjustment Reason/i), 'NEFT partial settlement')

    await user.click(screen.getByRole('button', { name: /Apply Adjustment/i }))

    await waitFor(() => {
      expect(capturedAdjustmentBody).toEqual({
        type: 'PARTIAL_PAYMENT',
        amount: 25000,
        referenceId: 'UTR-9988',
        reason: 'NEFT partial settlement',
      })
    })

    // 2. Open Credit History Modal and filter by PARTIAL_PAYMENT
    const historyBtn = await screen.findByRole('button', { name: /Credit History/i })
    await user.click(historyBtn)

    expect(await screen.findByText(/Initial onboarding credit limit/i)).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText(/Filter ledger by event type/i), 'PARTIAL_PAYMENT')

    await waitFor(() => {
      expect(capturedHistoryUrl).toContain('type=PARTIAL_PAYMENT')
    })
    expect(await screen.findByText(/NEFT partial settlement/i)).toBeInTheDocument()
  }, 15000)
})
