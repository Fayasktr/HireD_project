import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetLocalStatements } from '../Api/StatementApi'
import { server } from '@/Test/Setup'
import { http, HttpResponse } from 'msw'

function renderApp(initialPath = '/invoices') {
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

describe('Invoices & Month-End Statements Desk Suite (PRD A-12 / ADM-035 to ADM-039)', () => {
  beforeEach(() => {
    resetLocalStatements()
    useAuthStore.getState().clearSession()

    // Sign in an active accounts admin (adm_ops_001)
    useAuthStore.getState().setSession({
      accessToken: 'valid_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_ops_001',
        email: 'operations@hired.com',
        name: 'Operations Admin',
        isSuperAdmin: false,
        role: 'ACCOUNTS',
      },
    })
  })

  it('renders Invoices & Statements dashboard with KPI metrics and data table', async () => {
    renderApp('/invoices')

    // 1. Verify Page Navigation and absence of removed banner texts
    expect((await screen.findAllByText('Invoices & Statements Desk'))[0]).toBeInTheDocument()
    expect(screen.queryByText(/TWO-PERSON VERIFICATION/i)).not.toBeInTheDocument()

    // 2. Verify 4 KPI Summary Cards matching the redesign
    expect(screen.getByText('TOTAL STATEMENTS')).toBeInTheDocument()
    expect(screen.getByText('VERIFIED & BILLED')).toBeInTheDocument()
    expect(screen.getByText('PENDING 2ND VERIFICATION')).toBeInTheDocument()
    expect(screen.getByText('REJECTED')).toBeInTheDocument()

    // 3. Verify Reference Statement Rows in table
    const row1 = await screen.findByTestId('statement-row-stmt-hdp-001')
    expect(within(row1).getByText('Venkitesh Logistics')).toBeInTheDocument()
    expect(within(row1).getByText('#HDP-2026-001')).toBeInTheDocument()

    const row2 = screen.getByTestId('statement-row-stmt-hdp-002')
    expect(within(row2).getByText('Metro Movers Pvt Ltd')).toBeInTheDocument()
    expect(within(row2).getByText('#HDP-2026-002')).toBeInTheDocument()

    const row3 = screen.getByTestId('statement-row-stmt-hdp-003')
    expect(within(row3).getByText('SafeRide Enterprises')).toBeInTheDocument()
    expect(within(row3).getByText('#HDP-2026-003')).toBeInTheDocument()
  })

  it('filters statements by workflow tabs (Pending My Verification, Pending 2nd Verification, Approved, Settled, Rejected)', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    // Wait for initial load
    await screen.findByTestId('statement-row-stmt-hdp-001')

    // 1. Click "Pending 2nd Verification" tab
    const pending2ndTab = screen.getByRole('button', { name: /Pending 2nd Verification/i })
    await user.click(pending2ndTab)

    await waitFor(() => {
      expect(screen.getByTestId('statement-row-stmt-hdp-002')).toBeInTheDocument()
      expect(screen.queryByTestId('statement-row-stmt-hdp-005')).not.toBeInTheDocument() // Settled one
    })

    // 2. Click "Pending My Verification" tab
    const pendingMyTab = screen.getByRole('button', { name: /Pending My Verification/i })
    await user.click(pendingMyTab)

    await waitFor(() => {
      expect(screen.getByTestId('statement-row-stmt-hdp-003')).toBeInTheDocument()
      expect(screen.queryByTestId('statement-row-stmt-hdp-001')).not.toBeInTheDocument()
    })

    // 3. Click "Settled" tab
    const settledTab = screen.getByRole('button', { name: /^Settled/i })
    await user.click(settledTab)

    await waitFor(() => {
      expect(screen.getByTestId('statement-row-stmt-hdp-005')).toBeInTheDocument()
    })

    // 4. Click "Rejected" tab
    const rejectedTab = screen.getByRole('button', { name: /^Rejected/i })
    await user.click(rejectedTab)

    await waitFor(() => {
      expect(screen.getByTestId('statement-row-stmt-hdp-004')).toBeInTheDocument()
    })
  })

  it('filters statements by search input', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    await screen.findByTestId('statement-row-stmt-hdp-001')

    const searchInput = screen.getByPlaceholderText(/search by company, statement ID/i)
    await user.type(searchInput, 'QuickMove')

    await waitFor(() => {
      const row = screen.getByTestId('statement-row-stmt-hdp-004')
      expect(within(row).getByText('QuickMove Solutions')).toBeInTheDocument()
      expect(within(row).getByText('#HDP-2026-004')).toBeInTheDocument()
      expect(screen.queryByTestId('statement-row-stmt-hdp-001')).not.toBeInTheDocument()
    })
  })

  it('filters statements by month dropdown via filter drawer and apply button', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    await screen.findByTestId('statement-row-stmt-hdp-001')

    // Open filter drawer
    const filterBtn = await screen.findByRole('button', { name: /filters/i })
    await user.click(filterBtn)

    const monthSelect = screen.getByLabelText(/filter by billing month/i)
    await user.selectOptions(monthSelect, '2026-08')

    // Click Apply Filters button
    const applyBtn = screen.getByRole('button', { name: /apply filters/i })
    await user.click(applyBtn)

    await waitFor(() => {
      const row = screen.getByTestId('statement-row-stmt-hdp-005')
      expect(within(row).getByText('Urban Fleet Services')).toBeInTheDocument()
      expect(screen.queryByTestId('statement-row-stmt-hdp-001')).not.toBeInTheDocument()
    })
  })

  it('generates a new monthly statement draft for a corporate partner (ADM-035)', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    await screen.findByTestId('statement-row-stmt-hdp-001')

    // Click "Generate Statement" button in header
    const generateBtn = screen.getByRole('button', { name: /^generate statement$/i })
    await user.click(generateBtn)

    // Verify modal is open
    expect(await screen.findByText('Generate Monthly Statement Draft')).toBeInTheDocument()

    // Target month: set 2026-08 (scope within dialog)
    const dialog = screen.getByRole('dialog')
    const monthInput = within(dialog).getByLabelText(/billing month/i)
    await user.clear(monthInput)
    await user.type(monthInput, '2026-08')

    // Submit modal (scope within dialog)
    const submitBtn = within(dialog).getByRole('button', { name: /^generate statement$/i })
    await user.click(submitBtn)

    // Verify modal closed and new draft appears in table
    await waitFor(() => {
      expect(screen.queryByText('Generate Monthly Statement Draft')).not.toBeInTheDocument()
      expect(within(screen.getByRole('table')).getByText('Aug 2026')).toBeInTheDocument()
    })
  })

  it('opens statement inspection drawer to review financial summary, dual verification trail, and line items (ADM-036)', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    const row = await screen.findByTestId('statement-row-stmt-hdp-001')
    const viewBtn = within(row).getByRole('button', { name: /view statement/i })
    await user.click(viewBtn)

    // Drawer should open
    expect(await screen.findByText('Month-End Billing Statement for 2026-10')).toBeInTheDocument()
    expect(screen.getByText('Dual-Admin Verification Governance Trail')).toBeInTheDocument()
    expect(screen.getByText('Corporate Client Details')).toBeInTheDocument()
    expect(screen.getAllByText('venkiteshns2001@gmail.com')[0]).toBeInTheDocument()

    // Line items ledger
    expect(screen.getByText('TRP-20261012-0001')).toBeInTheDocument()
    expect(screen.getAllByText('Rajesh Kumar')[0]).toBeInTheDocument()
    expect(screen.getByText('Zero Double-Billing Immunity')).toBeInTheDocument()

    // Close drawer via the Close button inside the drawer
    const drawerContainer = screen.getByText('Month-End Billing Statement for 2026-10').closest('.fixed')!
    const closeBtn = within(drawerContainer as HTMLElement).getByRole('button', { name: /^close$/i })
    await user.click(closeBtn)

    await waitFor(() => {
      expect(screen.queryByText('Month-End Billing Statement for 2026-10')).not.toBeInTheDocument()
    })
  })

  it('creator admin signs off draft statement (transitions DRAFT -> PENDING_VERIFICATION) (ADM-037)', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    // Go to Pending My Verification
    const myTab = await screen.findByRole('button', { name: /Pending My Verification/i })
    await user.click(myTab)

    const row = await screen.findByTestId('statement-row-stmt-hdp-003')
    expect(within(row).getByText('SafeRide Enterprises')).toBeInTheDocument()

    // Click "Verify Statement" (sign off) button on draft row
    const signOffBtn = within(row).getByRole('button', { name: /Verify Statement/i })
    await user.click(signOffBtn)

    // Verify Sign Off modal
    expect(await screen.findByText('Creator Sign-Off & Lock Draft')).toBeInTheDocument()
    expect(screen.getByText(/Two-Person Verification Rule \(Step 1 of 2\)/i)).toBeInTheDocument()

    // Confirm sign-off
    const confirmBtn = screen.getByRole('button', { name: /confirm sign-off/i })
    await user.click(confirmBtn)

    // Modal closes and statement leaves Pending My Verification tab
    await waitFor(() => {
      expect(screen.queryByText('Creator Sign-Off & Lock Draft')).not.toBeInTheDocument()
      expect(screen.queryByTestId('statement-row-stmt-hdp-003')).not.toBeInTheDocument()
    })

    // Check Pending 2nd Verification tab
    const pendingTab = screen.getByRole('button', { name: /Pending 2nd Verification/i })
    await user.click(pendingTab)

    await waitFor(() => {
      expect(screen.getByTestId('statement-row-stmt-hdp-003')).toBeInTheDocument()
    })
  })

  it('enforces two-person verification guard: blocks creator admin from approving their own statement (ADM-038)', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    // Go to Pending 2nd Verification
    const pendingTab = await screen.findByRole('button', { name: /Pending 2nd Verification/i })
    await user.click(pendingTab)

    // stmt-202610-001 has creatorAdminId: 'adm_ops_001', matching logged in user!
    // Search for Delta Freight Logistics
    const searchInput = screen.getByPlaceholderText(/search by company, statement ID/i)
    await user.type(searchInput, 'Delta')

    const dfRow = await screen.findByTestId('statement-row-stmt-202610-001')
    const verifyBtn = within(dfRow).getByRole('button', { name: /Verify & Approve/i })
    await user.click(verifyBtn)

    // Modal opens
    expect(await screen.findByText('Two-Person Verification Audit (Step 2 of 2)')).toBeInTheDocument()

    // Verify guard message is displayed
    expect(screen.getByText('Dual-Admin Separation of Duty Guard:')).toBeInTheDocument()
    expect(screen.getByText(/You signed off on this statement as its creator/i)).toBeInTheDocument()

    // Approve button should be disabled
    const approveBtn = screen.getByRole('button', { name: /approve & mark verified/i })
    expect(approveBtn).toBeDisabled()
  })

  it('second administrator audits and verifies statement (transitions PENDING_VERIFICATION -> VERIFIED) (ADM-038)', async () => {
    const user = userEvent.setup()

    // Switch logged-in admin to a SECOND administrator (adm_auditor_002)
    useAuthStore.getState().setSession({
      accessToken: 'auditor_jwt_token',
      expiresIn: 900,
      admin: {
        id: 'adm_auditor_002',
        email: 'auditor@hired.com',
        name: 'Finance Auditor',
        isSuperAdmin: true,
        role: 'SUPER_ADMIN',
      },
    })

    renderApp('/invoices')

    const pendingTab = await screen.findByRole('button', { name: /Pending 2nd Verification/i })
    await user.click(pendingTab)

    const metroRow = await screen.findByTestId('statement-row-stmt-hdp-002')
    const verifyBtn = within(metroRow).getByRole('button', { name: /Verify & Approve/i })
    await user.click(verifyBtn)

    // Modal opens without restriction
    expect(await screen.findByText('Two-Person Verification Audit (Step 2 of 2)')).toBeInTheDocument()
    expect(screen.getByText(/Authorized as secondary verifier/i)).toBeInTheDocument()

    // Approve button should be enabled
    const approveBtn = screen.getByRole('button', { name: /approve & mark verified/i })
    expect(approveBtn).not.toBeDisabled()
    await user.click(approveBtn)

    // Modal closes and statement is now VERIFIED
    await waitFor(() => {
      expect(screen.queryByText('Two-Person Verification Audit (Step 2 of 2)')).not.toBeInTheDocument()
      expect(screen.queryByTestId('statement-row-stmt-hdp-002')).not.toBeInTheDocument() // Left pending tab
    })
  })

  it('second administrator rejects pending statement with audit reason (reverts to DRAFT) (ADM-038)', async () => {
    const user = userEvent.setup()

    // Sign in secondary auditor
    useAuthStore.getState().setSession({
      accessToken: 'auditor_jwt_token',
      expiresIn: 900,
      admin: {
        id: 'adm_auditor_002',
        email: 'auditor@hired.com',
        name: 'Finance Auditor',
        isSuperAdmin: true,
        role: 'SUPER_ADMIN',
      },
    })

    renderApp('/invoices')

    const pendingTab = await screen.findByRole('button', { name: /Pending 2nd Verification/i })
    await user.click(pendingTab)

    const metroRow = await screen.findByTestId('statement-row-stmt-hdp-002')
    const verifyBtn = within(metroRow).getByRole('button', { name: /Verify & Approve/i })
    await user.click(verifyBtn)

    // Select "Reject to Draft"
    const rejectToggle = screen.getByRole('button', { name: /reject to draft/i })
    await user.click(rejectToggle)

    // Enter rejection memo
    const reasonInput = screen.getByPlaceholderText(/detail the discrepancy/i)
    await user.type(reasonInput, 'Trip fuel surcharge mismatch')

    // Confirm rejection
    const confirmRejectBtn = screen.getByRole('button', { name: /reject & return to draft/i })
    await user.click(confirmRejectBtn)

    // Modal closes
    await waitFor(() => {
      expect(screen.queryByText('Two-Person Verification Audit (Step 2 of 2)')).not.toBeInTheDocument()
    })
  })

  it('records external bank settlement with UTR number for approved statement', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    // Click "Approved for Settlement" tab
    const approvedTab = await screen.findByRole('button', { name: /Approved for Settlement/i })
    await user.click(approvedTab)

    const row = await screen.findByTestId('statement-row-stmt-hdp-001')
    expect(within(row).getByText('Venkitesh Logistics')).toBeInTheDocument()

    // Open ⋮ menu on Venkitesh Logistics row
    const menuBtn = within(row).getByRole('button', { name: /more actions/i })
    await user.click(menuBtn)

    // Click "Record Settlement" in dropdown
    const recordBtn = await screen.findByRole('button', { name: /record settlement/i })
    await user.click(recordBtn)

    // Settle Modal opens
    expect(await screen.findByText('Record Bank Payment & Settlement')).toBeInTheDocument()
    expect(screen.getAllByText(/Venkitesh Logistics/i)[0]).toBeInTheDocument()

    // Enter UTR
    const utrInput = screen.getByPlaceholderText(/TXN982347/i)
    await user.type(utrInput, 'UTR-TEST-20261028-001')

    // Submit settlement
    const confirmBtn = screen.getByRole('button', { name: /^Record Settlement$/i })
    await user.click(confirmBtn)

    // Modal closes
    await waitFor(() => {
      expect(screen.queryByText('Record Bank Payment & Settlement')).not.toBeInTheDocument()
    })

    // Click Settled tab to verify it is now settled
    const settledTab = screen.getByRole('button', { name: /^Settled/i })
    await user.click(settledTab)

    await waitFor(() => {
      const settledRow = screen.getByTestId('statement-row-stmt-hdp-001')
      expect(within(settledRow).getByText('Venkitesh Logistics')).toBeInTheDocument()
      expect(within(settledRow).getByText(/UTR-TEST-20261028-001/i)).toBeInTheDocument()
    })
  })

  it('displays expense totals and consolidated drivers summary in statement details drawer', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    const row = await screen.findByTestId('statement-row-stmt-hdp-001')
    const viewBtn = within(row).getByRole('button', { name: /view statement/i })
    await user.click(viewBtn)

    // Verify Approved Expenses metric
    expect(await screen.findByText('Approved Expenses')).toBeInTheDocument()
    expect(screen.getByText('₹2,500')).toBeInTheDocument()

    // Verify Driver Consolidation Summary table
    expect(screen.getByText(/Driver Consolidation Summary/i)).toBeInTheDocument()
    expect(screen.getAllByText('Rajesh Kumar')[0]).toBeInTheDocument()
    expect(screen.getAllByText('Suresh Babu')[0]).toBeInTheDocument()

    // Verify line item expenses column
    expect(screen.getAllByText('Approved Exp.')[0]).toBeInTheDocument()
    expect(screen.getByText('(1 exp)')).toBeInTheDocument()
  })

  it('enforces rejection reason requirement when returning statement to draft', async () => {
    const user = userEvent.setup()

    // Sign in secondary auditor
    useAuthStore.getState().setSession({
      accessToken: 'auditor_jwt_token',
      expiresIn: 900,
      admin: {
        id: 'adm_auditor_002',
        email: 'auditor@hired.com',
        name: 'Finance Auditor',
        isSuperAdmin: true,
        role: 'SUPER_ADMIN',
      },
    })

    renderApp('/invoices')

    const pendingTab = await screen.findByRole('button', { name: /Pending 2nd Verification/i })
    await user.click(pendingTab)

    const metroRow = await screen.findByTestId('statement-row-stmt-hdp-002')
    const verifyBtn = within(metroRow).getByRole('button', { name: /Verify & Approve/i })
    await user.click(verifyBtn)

    // Select "Reject to Draft"
    const rejectToggle = screen.getByRole('button', { name: /reject to draft/i })
    await user.click(rejectToggle)

    // Try submitting without typing a reason
    const confirmRejectBtn = screen.getByRole('button', { name: /reject & return to draft/i })
    await user.click(confirmRejectBtn)

    // Error message should appear
    expect(await screen.findByText(/Please provide an audit rejection reason/i)).toBeInTheDocument()
  })

  it('does NOT fetch companies when admin opens invoice page, and ONLY calls when admin clicks generate statement button', async () => {
    let companiesApiCallCount = 0
    const listener = ({ request }: { request: Request }) => {
      const url = new URL(request.url)
      if (url.pathname === '/api/v1/staff/companies' || url.pathname === '/api/v1/admin/companies') {
        companiesApiCallCount++
      }
    }
    server.events.on('request:start', listener)

    try {
      const user = userEvent.setup()
      renderApp('/invoices')

      // Wait for statements to load on initial invoice page load
      await screen.findByTestId('statement-row-stmt-hdp-001')

      // Verify companies endpoint was NEVER called on page load
      expect(companiesApiCallCount).toBe(0)

      // Click the "Generate Statement" button
      const generateBtn = screen.getByRole('button', { name: /^generate statement$/i })
      await user.click(generateBtn)

      // Modal opens
      expect(await screen.findByText('Generate Monthly Statement Draft')).toBeInTheDocument()

      // Verify companies endpoint was called after clicking Generate Statement
      await waitFor(() => {
        expect(companiesApiCallCount).toBeGreaterThanOrEqual(1)
      })
    } finally {
      server.events.removeListener('request:start', listener)
    }
  })

  it('records a credit note against the selected published statement', async () => {
    let adjustment: unknown
    server.use(http.post('*/api/v1/staff/statements/stmt-hdp-001/adjustments', async ({ request }) => {
      adjustment = await request.json()
      return HttpResponse.json({ data: { id: 'stmt-hdp-001', creditNoteTotal: 200 } }, { status: 201 })
    }))
    const user = userEvent.setup()
    renderApp('/invoices')
    const row = await screen.findByTestId('statement-row-stmt-hdp-001')
    await user.click(within(row).getByRole('button', { name: /view statement/i }))
    await user.click(await screen.findByRole('button', { name: /^record adjustment$/i }))
    await user.type(screen.getByLabelText('Amount (₹)'), '200')
    await user.type(screen.getByLabelText('Credit note number'), 'CN-101')
    await user.type(screen.getByLabelText('Reason'), 'Agreed service adjustment')
    const dialog = screen.getByRole('dialog', { name: /^adjust /i })
    await user.click(within(dialog).getByRole('button', { name: /^record adjustment$/i }))
    await waitFor(() => expect(adjustment).toEqual({
      type: 'CREDIT_NOTE', amount: 200, reference: 'CN-101', reason: 'Agreed service adjustment',
    }))
  })

  it('only enables the invoice action for completed B2C trips', async () => {
    server.use(http.get('*/api/v1/staff/b2c/trips', () => HttpResponse.json({
      success: true,
      data: {
        items: [
          { id: 'ongoing', tripCode: 'RETAIL-OPEN', status: 'STARTED', tripAmount: 500 },
          { id: 'closed', tripCode: 'RETAIL-CLOSED', status: 'COMPLETED', tripAmount: 500 },
        ],
        total: 2,
        page: 1,
        limit: 20,
      },
    })))
    const user = userEvent.setup()
    renderApp('/invoices')
    await user.click(screen.getByRole('button', { name: /B2C Individual Trips/i }))
    const activeTrip = await screen.findByRole('row', { name: /RETAIL-OPEN/ })
    const completedTrip = screen.getByRole('row', { name: /RETAIL-CLOSED/ })

    expect(within(activeTrip).getByRole('button', { name: 'Invoice' })).toBeDisabled()
    expect(within(completedTrip).getByRole('button', { name: 'Invoice' })).toBeEnabled()
  })

  it('allows ACCOUNTS to switch to B2C Individual Trips and open B2C Packages from InvoicesPage', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    await screen.findByTestId('statement-row-stmt-hdp-001')

    await user.click(screen.getByRole('button', { name: /B2C Individual Trips/i }))
    expect(await screen.findByText('B2C Individual Trip Billing')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /B2C Packages/i }))
    expect(await screen.findByText(/B2C Retail Pricing Packages/i)).toBeInTheDocument()
  })

  it('allows ACCOUNTS to navigate to /trips/:id from statement line items in StatementDetailDrawer', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/invoices')

    const row = await screen.findByTestId('statement-row-stmt-hdp-001')
    const viewBtn = within(row).getByRole('button', { name: /view statement/i })
    await user.click(viewBtn)

    const tripLinks = await screen.findAllByTitle('Inspect trip details')
    expect(tripLinks.length).toBeGreaterThan(0)
    expect(tripLinks[0]).toHaveAttribute('href', expect.stringMatching(/^\/trips\/.+/))

    await user.click(tripLinks[0])
    await waitFor(() => {
      expect(router.state.location.pathname).toMatch(/^\/trips\/.+/)
    })
  })

  it('allows ACCOUNTS to switch to Completed B2B Trips tab and inspect trips before statement generation', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    await screen.findByTestId('statement-row-stmt-hdp-001')

    await user.click(screen.getByRole('button', { name: /Completed B2B Trips/i }))
    expect(await screen.findByRole('heading', { name: /Completed B2B Trips/i })).toBeInTheDocument()
  })

  it('shows trip line items and Inspect links inside VerifyStatementModal before approving', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    const metroRow = await screen.findByTestId('statement-row-stmt-hdp-002')
    const verifyBtn = within(metroRow).getByRole('button', { name: /Verify & Approve/i })
    await user.click(verifyBtn)

    expect(await screen.findByText('Two-Person Verification Audit (Step 2 of 2)')).toBeInTheDocument()
    expect(screen.getByText(/Inspect trips before approving/i)).toBeInTheDocument()
  })

  it('shows Waiting for 2nd verification badge on statements created/signed off by the current user', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    const pendingTab = await screen.findByRole('button', { name: /Pending 2nd Verification/i })
    await user.click(pendingTab)

    const dfRow = await screen.findByTestId('statement-row-stmt-202610-001')
    expect(within(dfRow).getByTestId('waiting-second-verification-badge')).toHaveTextContent(
      /Waiting for 2nd verification/i
    )

    const metroRow = await screen.findByTestId('statement-row-stmt-hdp-002')
    expect(within(metroRow).queryByTestId('waiting-second-verification-badge')).not.toBeInTheDocument()
  })
})
