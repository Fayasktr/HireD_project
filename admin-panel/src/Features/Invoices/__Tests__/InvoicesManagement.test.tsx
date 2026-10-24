import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { routes } from '@/App/Router'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetLocalStatements } from '../Api/StatementApi'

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

    // Sign in an active operations admin (adm_ops_001)
    useAuthStore.getState().setSession({
      accessToken: 'valid_admin_token',
      expiresIn: 900,
      admin: {
        id: 'adm_ops_001',
        email: 'operations@hired.com',
        name: 'Operations Admin',
        isSuperAdmin: false,
        role: 'DISPATCHER',
      },
    })
  })

  it('renders Invoices & Statements dashboard with KPI metrics and data table', async () => {
    renderApp('/invoices')

    // 1. Verify Page Header
    expect(await screen.findByText('Invoices & Statements Desk')).toBeInTheDocument()
    expect(screen.getByText(/Two-Person Rule/i)).toBeInTheDocument()

    // 2. Verify KPI Metric Cards
    expect(screen.getByText('Verified & Billed')).toBeInTheDocument()
    expect(screen.getByText('Pending 2nd Verification')).toBeInTheDocument()
    expect(screen.getByText('Verified (Ready to Publish)')).toBeInTheDocument()
    expect(screen.getByText('Published to Clients')).toBeInTheDocument()

    // 3. Verify Reference Statement Rows in table
    expect(await screen.findByText('STMT-202610-DF01')).toBeInTheDocument()
    expect(screen.getByText('Delta Freight Logistics')).toBeInTheDocument()
    expect(screen.getByText('STMT-202610-VL02')).toBeInTheDocument()
    expect(screen.getByText('Venkitesh Logistics')).toBeInTheDocument()
  })

  it('filters statements by status tabs (Pending Verification, Draft, Verified, Published)', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    expect(await screen.findByText('STMT-202610-DF01')).toBeInTheDocument()

    // Click "Pending Verification" tab
    const pendingTab = screen.getByRole('button', { name: /^Pending Verification$/i })
    await user.click(pendingTab)

    await waitFor(() => {
      expect(screen.getByText('STMT-202610-DF01')).toBeInTheDocument()
      expect(screen.queryByText('STMT-202609-AP03')).not.toBeInTheDocument() // Published one
    })

    // Click "Drafts" tab
    const draftTab = screen.getByRole('button', { name: /^Drafts$/i })
    await user.click(draftTab)

    await waitFor(() => {
      expect(screen.getByText('STMT-202610-ZR04')).toBeInTheDocument()
      expect(screen.queryByText('STMT-202610-DF01')).not.toBeInTheDocument()
    })

    // Click "Published" tab
    const publishedTab = screen.getByRole('button', { name: /^Published$/i })
    await user.click(publishedTab)

    await waitFor(() => {
      expect(screen.getByText('STMT-202609-AP03')).toBeInTheDocument()
    })
  })

  it('filters statements by search input', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    expect(await screen.findByText('STMT-202610-DF01')).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText(/search statements or clients/i)
    await user.type(searchInput, 'Zenith')

    await waitFor(() => {
      expect(screen.getByText('STMT-202610-ZR04')).toBeInTheDocument()
      expect(screen.getByText('Zenith Retail Services')).toBeInTheDocument()
      expect(screen.queryByText('Delta Freight Logistics')).not.toBeInTheDocument()
    })
  })

  it('generates a new monthly statement draft for a corporate partner (ADM-035)', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    expect(await screen.findByText('STMT-202610-DF01')).toBeInTheDocument()

    // Click "Generate Statement" button in header
    const generateBtn = screen.getByRole('button', { name: /generate statement/i })
    await user.click(generateBtn)

    // Verify modal is open
    expect(await screen.findByText('Generate Monthly Statement Draft')).toBeInTheDocument()

    // Target month: set 2026-08
    const monthInput = screen.getByLabelText(/billing month/i)
    await user.clear(monthInput)
    await user.type(monthInput, '2026-08')

    // Submit modal (scope within dialog)
    const dialog = screen.getByRole('dialog')
    const submitBtn = within(dialog).getByRole('button', { name: /^generate statement$/i })
    await user.click(submitBtn)

    // Verify modal closed and new draft appears in table
    await waitFor(() => {
      expect(screen.queryByText('Generate Monthly Statement Draft')).not.toBeInTheDocument()
      expect(screen.getByText('2026-08')).toBeInTheDocument()
    })
  })

  it('opens statement inspection drawer to review financial summary, dual verification trail, and line items (ADM-036)', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    const dfRow = await screen.findByTestId('statement-row-stmt-202610-001')
    await user.click(dfRow)

    // Drawer should open
    expect(await screen.findByText('Month-End Billing Statement for 2026-10')).toBeInTheDocument()
    expect(screen.getByText('Dual-Admin Verification Governance Trail')).toBeInTheDocument()
    expect(screen.getByText('Corporate Client Details')).toBeInTheDocument()
    expect(screen.getAllByText('accounts@deltafreight.com')[0]).toBeInTheDocument()

    // Line items ledger
    expect(screen.getByText('TRP-20261012-0001')).toBeInTheDocument()
    expect(screen.getByText('Rajesh Kumar')).toBeInTheDocument()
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

    // Go to Drafts
    const draftTab = await screen.findByRole('button', { name: /^Drafts$/i })
    await user.click(draftTab)

    expect(await screen.findByText('STMT-202610-ZR04')).toBeInTheDocument()

    // Click "Sign Off" button on draft row
    const zrRow = await screen.findByTestId('statement-row-stmt-202610-004')
    const signOffBtn = within(zrRow).getByRole('button', { name: /sign off/i })
    await user.click(signOffBtn)

    // Verify Sign Off modal
    expect(await screen.findByText('Creator Sign-Off & Lock Draft')).toBeInTheDocument()
    expect(screen.getByText(/Two-Person Verification Rule \(Step 1 of 2\)/i)).toBeInTheDocument()

    // Confirm sign-off
    const confirmBtn = screen.getByRole('button', { name: /confirm sign-off/i })
    await user.click(confirmBtn)

    // Modal closes and statement is now PENDING_VERIFICATION
    await waitFor(() => {
      expect(screen.queryByText('Creator Sign-Off & Lock Draft')).not.toBeInTheDocument()
      expect(screen.queryByText('STMT-202610-ZR04')).not.toBeInTheDocument() // Left drafts tab!
    })

    // Check Pending Verification tab
    const pendingTab = screen.getByRole('button', { name: /^Pending Verification$/i })
    await user.click(pendingTab)

    await waitFor(() => {
      expect(screen.getByText('STMT-202610-ZR04')).toBeInTheDocument()
    })
  })

  it('enforces two-person verification guard: blocks creator admin from approving their own statement (ADM-038)', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    // STMT-202610-001 has creatorAdminId: 'adm_ops_001', which matches our logged in user!
    const pendingTab = await screen.findByRole('button', { name: /^Pending Verification$/i })
    await user.click(pendingTab)

    const dfRow = await screen.findByTestId('statement-row-stmt-202610-001')
    const verifyBtn = within(dfRow).getByRole('button', { name: /^verify$/i })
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

    const pendingTab = await screen.findByRole('button', { name: /^Pending Verification$/i })
    await user.click(pendingTab)

    const dfRow = await screen.findByTestId('statement-row-stmt-202610-001')
    const verifyBtn = within(dfRow).getByRole('button', { name: /^verify$/i })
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
      expect(screen.queryByText('STMT-202610-DF01')).not.toBeInTheDocument() // Left pending tab
    })

    // Check Verified tab
    const verifiedTab = screen.getByRole('button', { name: /^Verified$/i })
    await user.click(verifiedTab)

    await waitFor(() => {
      expect(screen.getByText('STMT-202610-DF01')).toBeInTheDocument()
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

    const pendingTab = await screen.findByRole('button', { name: /^Pending Verification$/i })
    await user.click(pendingTab)

    const dfRow = await screen.findByTestId('statement-row-stmt-202610-001')
    const verifyBtn = within(dfRow).getByRole('button', { name: /^verify$/i })
    await user.click(verifyBtn)

    // Select "Reject to Draft"
    const rejectToggle = screen.getByRole('button', { name: /reject to draft/i })
    await user.click(rejectToggle)

    // Enter rejection memo
    const reasonInput = screen.getByPlaceholderText(/detail the discrepancy/i)
    await user.type(reasonInput, 'Trip TRP-20261014-0004 toll reimbursement missing')

    // Confirm rejection
    const confirmRejectBtn = screen.getByRole('button', { name: /reject & return to draft/i })
    await user.click(confirmRejectBtn)

    // Modal closes, statement reverts to DRAFT
    await waitFor(() => {
      expect(screen.queryByText('Two-Person Verification Audit (Step 2 of 2)')).not.toBeInTheDocument()
    })

    // Check Drafts tab
    const draftTab = screen.getByRole('button', { name: /^Drafts$/i })
    await user.click(draftTab)

    await waitFor(() => {
      expect(screen.getByText('STMT-202610-DF01')).toBeInTheDocument()
    })
  })

  it('publishes verified statement to client B2B portal (transitions VERIFIED -> PUBLISHED) (ADM-039)', async () => {
    const user = userEvent.setup()
    renderApp('/invoices')

    // Go to Verified tab
    const verifiedTab = await screen.findByRole('button', { name: /^Verified$/i })
    await user.click(verifiedTab)

    // STMT-202610-VL02 is VERIFIED
    expect(await screen.findByText('STMT-202610-VL02')).toBeInTheDocument()

    const vlRow = await screen.findByTestId('statement-row-stmt-202610-002')
    const publishBtn = within(vlRow).getByRole('button', { name: /^publish$/i })
    await user.click(publishBtn)

    // Verify modal opens
    expect(await screen.findByText('Publish Statement to Client Portal')).toBeInTheDocument()
    expect(screen.getByText(/Automated invoice notification will be dispatched/i)).toBeInTheDocument()

    // Confirm publication
    const dialog = screen.getByRole('dialog')
    const confirmPublishBtn = within(dialog).getByRole('button', { name: /^publish statement$/i })
    await user.click(confirmPublishBtn)

    // Modal closes, statement transitions to PUBLISHED
    await waitFor(() => {
      expect(screen.queryByText('Publish Statement to Client Portal')).not.toBeInTheDocument()
      expect(screen.queryByText('STMT-202610-VL02')).not.toBeInTheDocument() // Left verified tab
    })

    // Check Published tab
    const publishedTab = screen.getByRole('button', { name: /^Published$/i })
    await user.click(publishedTab)

    await waitFor(() => {
      expect(screen.getByText('STMT-202610-VL02')).toBeInTheDocument()
    })
  })
})
