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
import { COMPANY_ENDPOINTS } from '@/Features/B2B/Api/Endpoints'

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

describe('B2B Corporate Partner Management Suite (EPIC-03 / US-012 to US-016)', () => {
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
        role: 'admin',
        isSuperAdmin: false,
      },
    })
  })

  it('renders corporate partners dashboard with KPI metrics and data table', async () => {
    renderApp('/companies')

    expect(await screen.findByRole('heading', { name: /Companies|Corporate Partners/i })).toBeInTheDocument()

    // KPI Cards
    expect(screen.getByText('TOTAL COMPANIES')).toBeInTheDocument()
    expect(screen.getByText('ACTIVE')).toBeInTheDocument()
    expect(screen.getByText('INACTIVE')).toBeInTheDocument()

    // Table rows
    expect(await screen.findByText('Metro Retail Pvt Ltd')).toBeInTheDocument()
    expect(screen.getByText('29ABCDE1234F1Z5')).toBeInTheDocument()
    expect(screen.getByText('ops@metroretail.com')).toBeInTheDocument()
    expect(screen.getByText('QuickCart Hyperlocal Pvt Ltd')).toBeInTheDocument()
    expect(screen.getByText('Zenith Logistics India')).toBeInTheDocument()
  })

  it('filters corporate partners by search query and status tabs', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    expect(await screen.findByText('Metro Retail Pvt Ltd')).toBeInTheDocument()

    // Search for "QuickCart"
    const searchInput = screen.getByPlaceholderText(/Search by company, contact or email|Search by legal name/i)
    await user.type(searchInput, 'QuickCart')

    await waitFor(() => {
      expect(screen.getByText('QuickCart Hyperlocal Pvt Ltd')).toBeInTheDocument()
      expect(screen.queryByText('Metro Retail Pvt Ltd')).not.toBeInTheDocument()
    })

    // Clear search
    await user.clear(searchInput)
    await waitFor(() => {
      expect(screen.getByText('Metro Retail Pvt Ltd')).toBeInTheDocument()
    })

    // Filter by SUSPENDED
    const suspendedTab = screen.getByRole('button', { name: /SUSPENDED|Inactive/i })
    await user.click(suspendedTab)

    await waitFor(() => {
      expect(screen.getByText('Zenith Logistics India')).toBeInTheDocument()
      expect(screen.queryByText('Metro Retail Pvt Ltd')).not.toBeInTheDocument()
    })

    // Restore to All Partners
    const allTab = screen.getByRole('button', { name: /All Partners|All/i })
    await user.click(allTab)

    await waitFor(() => {
      expect(screen.getByText('Metro Retail Pvt Ltd')).toBeInTheDocument()
      expect(screen.getByText('Zenith Logistics India')).toBeInTheDocument()
    })
  })

  it('US-012: validates 15-character Indian GSTIN and blocks invalid formats during onboarding', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    const onboardBtn = await screen.findByRole('button', { name: /Onboard Partner/i })
    await user.click(onboardBtn)

    expect(await screen.findByText('Onboard Corporate Partner')).toBeInTheDocument()

    // Fill invalid GSTIN
    const nameInput = screen.getByLabelText(/Corporate Legal Name/i)
    const gstinInput = screen.getByLabelText(/GSTIN \(15 Characters\)/i)
    const addressInput = screen.getByLabelText(/Billing Address/i)
    const spocNameInput = screen.getByLabelText(/SPOC Full Name/i)
    const spocEmailInput = screen.getByLabelText(/SPOC Work Email/i)
    const spocPhoneInput = screen.getByLabelText(/Phone Number/i)

    await user.type(nameInput, 'Acme Retail Ltd')
    await user.type(gstinInput, 'INVALID_GST_123')
    await user.type(addressInput, 'Indiranagar 100ft road, Bangalore')
    await user.type(spocNameInput, 'John Doe')
    await user.type(spocEmailInput, 'john@acme.com')
    await user.type(spocPhoneInput, '9876543210')

    const nextBtn = screen.getByRole('button', { name: /Next: Configure Split/i })
    await user.click(nextBtn)

    // Should stay on Step 1 and show GSTIN validation error
    expect(
      await screen.findByText(/GSTIN must match standard 15-character Indian format/i)
    ).toBeInTheDocument()
  }, 15000)

  it('US-012: displays exact 409 error message when corporate email already exists', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    const onboardBtn = await screen.findByRole('button', { name: /Onboard Partner/i })
    await user.click(onboardBtn)

    // Fill valid details with duplicate email
    await user.type(screen.getByLabelText(/Corporate Legal Name/i), 'Duplicate Partner Ltd')
    await user.type(screen.getByLabelText(/GSTIN \(15 Characters\)/i), '29ABCDE1234F1Z5')
    await user.type(screen.getByLabelText(/Billing Address/i), 'MG Road, Bangalore 560001')
    await user.type(screen.getByLabelText(/SPOC Full Name/i), 'Vikram Malhotra')
    await user.type(screen.getByLabelText(/SPOC Work Email/i), 'ops@metroretail.com') // already in mock DB
    await user.type(screen.getByLabelText(/Phone Number/i), '9876543201')

    const nextBtn = screen.getByRole('button', { name: /Next: Configure Split/i })
    await user.click(nextBtn)

    // Moved to Step 2
    expect(await screen.findByText(/Mandatory Contract Revenue Split/i)).toBeInTheDocument()

    const submitBtn = screen.getByRole('button', { name: /Complete Onboarding/i })
    await user.click(submitBtn)

    // Shows 409 Conflict message returned from backend
    expect(
      await screen.findByText('A corporate account with this email already exists.')
    ).toBeInTheDocument()
  }, 15000)

  it('US-012 & US-015: successfully onboards a new B2B partner with valid split configuration', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    const onboardBtn = await screen.findByRole('button', { name: /Onboard Partner/i })
    await user.click(onboardBtn)

    await user.type(screen.getByLabelText(/Corporate Legal Name/i), 'BigBasket Retail Corp')
    await user.type(screen.getByLabelText(/GSTIN \(15 Characters\)/i), '29AABCB2222A1Z3')
    await user.type(screen.getByLabelText(/Billing Address/i), 'Whitefield Tech Park, Bangalore 560066')
    await user.type(screen.getByLabelText(/SPOC Full Name/i), 'Sameer Verma')
    await user.type(screen.getByLabelText(/SPOC Work Email/i), 'sameer@bigbasket.com')
    await user.type(screen.getByLabelText(/Phone Number/i), '9812349999')

    const nextBtn = screen.getByRole('button', { name: /Next: Configure Split/i })
    await user.click(nextBtn)

    // Step 2 shows split controls & simulation
    expect(await screen.findByText('Mandatory Contract Revenue Split')).toBeInTheDocument()
    expect(screen.getByText(/Driver Payout/i)).toBeInTheDocument()
    expect(screen.getByText(/HireD Revenue/i)).toBeInTheDocument()

    const submitBtn = screen.getByRole('button', { name: /Complete Onboarding/i })
    await user.click(submitBtn)

    // Modal closes and new company appears in list
    expect(await screen.findByText('BigBasket Retail Corp')).toBeInTheDocument()
    expect(screen.getByText('29AABCB2222A1Z3')).toBeInTheDocument()
  }, 15000)

  it('US-013: requires mandatory audit reason (min 10 chars) when modifying legal name or GSTIN', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    expect(await screen.findByText('Metro Retail Pvt Ltd')).toBeInTheDocument()

    // Click row action for Metro Retail
    const metroRow = screen.getByText('Metro Retail Pvt Ltd').closest('[data-testid^="company-card"]')! as HTMLElement
    const editBtn = within(metroRow).getByRole('button', { name: /Edit Profile/i })
    await user.click(editBtn)

    expect(await screen.findByRole('heading', { name: /Edit Corporate Partner Profile/i })).toBeInTheDocument()

    // Modify Legal Name
    const nameInput = screen.getByLabelText(/Corporate Legal Name/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Metro Retail Global Pvt Ltd')

    // Warning alert appears
    expect(
      await screen.findByText(/Sensitive Commercial Entity Modification/i)
    ).toBeInTheDocument()

    // Audit reason field appears
    const auditReasonInput = screen.getByLabelText(/Compliance Audit Reason/i)
    expect(auditReasonInput).toBeInTheDocument()

    // Try submitting without audit reason
    const saveBtn = screen.getByRole('button', { name: /Save Changes/i })
    await user.click(saveBtn)

    expect(
      await screen.findByText(/Audit reason is mandatory \(min 10 characters\) when changing Legal Name or GSTIN/i)
    ).toBeInTheDocument()

    // Provide valid audit reason (min 10 characters)
    await user.type(auditReasonInput, 'Corporate restructuring approved by Board Resolution #891')
    await user.click(saveBtn)

    // Modal closes and updated name appears in table
    expect(await screen.findByText('Metro Retail Global Pvt Ltd')).toBeInTheDocument()
  })

  it('US-014: suspends corporate account with impact notice and mandatory reason, preserving active trips', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    expect(await screen.findByText('Metro Retail Pvt Ltd')).toBeInTheDocument()

    const metroRow = screen.getByText('Metro Retail Pvt Ltd').closest('[data-testid^="company-card"]')! as HTMLElement
    const suspendBtn = within(metroRow).getByRole('button', { name: /Suspend Account/i })
    await user.click(suspendBtn)

    expect(await screen.findByRole('heading', { name: /Suspend Corporate Partner/i })).toBeInTheDocument()
    expect(screen.getByText(/Operational Suspension Impact/i)).toBeInTheDocument()
    expect(screen.getByText(/Existing in-flight trips will continue unaffected to OTP fulfillment/i)).toBeInTheDocument()

    const reasonInput = screen.getByLabelText(/Suspension Reason/i)
    const confirmBtn = screen.getByRole('button', { name: /Confirm Suspension/i })

    // Reason too short (< 10 chars)
    await user.type(reasonInput, 'Bad')
    await user.click(confirmBtn)
    expect(
      await screen.findByText(/Please provide a mandatory justification of at least 10 characters/i)
    ).toBeInTheDocument()

    // Valid reason
    await user.clear(reasonInput)
    await user.type(reasonInput, 'Non-payment of invoice INV-2026-001 past 60-day credit period')
    await user.click(confirmBtn)

    // Status updates to SUSPENDED
    await waitFor(() => {
      const updatedRow = screen.getByText('Metro Retail Pvt Ltd').closest('[data-testid^="company-card"]')! as HTMLElement
      expect(updatedRow).toHaveTextContent(/Suspended/i)
    })
  })

  it('US-014: reactivates a suspended partner and restores service', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    expect(await screen.findByText('Zenith Logistics India')).toBeInTheDocument()

    const zenithRow = screen.getByText('Zenith Logistics India').closest('[data-testid^="company-card"]')! as HTMLElement
    const reactivateBtn = within(zenithRow).getByRole('button', { name: /Reactivate Account/i })
    await user.click(reactivateBtn)

    expect(await screen.findByRole('heading', { name: /Reactivate Corporate Partner/i })).toBeInTheDocument()
    expect(screen.getByText(/Restoration of Service/i)).toBeInTheDocument()

    const reasonInput = screen.getByLabelText(/Reactivation Reason/i)
    await user.type(reasonInput, 'Outstanding overdue balance paid in full via RTGS settlement')

    const confirmBtn = screen.getByRole('button', { name: /Confirm Reactivation/i })
    await user.click(confirmBtn)

    await waitFor(() => {
      const updatedRow = screen.getByText('Zenith Logistics India').closest('[data-testid^="company-card"]')! as HTMLElement
      expect(updatedRow).toHaveTextContent(/Active/i)
    })
  })

  it('US-015 & US-016: schedules forward-looking rate update with future timestamp and views rate history', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    expect(await screen.findByText('Metro Retail Pvt Ltd')).toBeInTheDocument()

    const metroRow = screen.getByText('Metro Retail Pvt Ltd').closest('[data-testid^="company-card"]')! as HTMLElement
    const configBtn = within(metroRow).getByRole('button', { name: /Configure Payout Split|Configure Commission/i })
    await user.click(configBtn)

    expect(
      await screen.findByRole('heading', { name: /Payout Split Configuration|Commercial Commission & Payout Split/i })
    ).toBeInTheDocument()
    expect(screen.getByText(/Forward-Looking Immutability Invariant/i)).toBeInTheDocument()

    // Check sample simulation is rendered
    expect(screen.getByText(/Simulated Sample Order Settlement/i)).toBeInTheDocument()

    // Set rationale
    const rationaleInput = screen.getByLabelText(/Commercial Rationale \/ Contract Reference/i)
    await user.type(rationaleInput, 'Annual incentive increase under Clause 5.2')

    // Submit schedule
    const scheduleBtn = screen.getByRole('button', { name: /Confirm Rate Schedule/i })
    await user.click(scheduleBtn)

    // Reopen modal to inspect history
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Payout Split Configuration|Commercial Commission & Payout Split/i })).not.toBeInTheDocument()
    })

    const metroRowAfter = screen.getByText('Metro Retail Pvt Ltd').closest('[data-testid^="company-card"]')! as HTMLElement
    const configBtnAfter = within(metroRowAfter).getByRole('button', { name: /Configure Payout Split|Configure Commission/i })
    await user.click(configBtnAfter)

    const historyTab = await screen.findByRole('button', { name: /Split History & Audit|Rate History & Audit/i })
    await user.click(historyTab)

    expect(await screen.findByText('SCHEDULED')).toBeInTheDocument()
    expect(screen.getByText('Annual incentive increase under Clause 5.2')).toBeInTheDocument()
  })

  it('opens 360 detail drawer when clicking on a company row', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    expect(await screen.findByText('Metro Retail Pvt Ltd')).toBeInTheDocument()

    // Click company row
    const metroRow = screen.getByText('Metro Retail Pvt Ltd')
    await user.click(metroRow)

    // Detail drawer slides over
    expect(await screen.findByRole('heading', { name: 'Metro Retail Pvt Ltd' })).toBeInTheDocument()
    expect(screen.getByText('Corporate Billing & Tax Registration')).toBeInTheDocument()
    expect(screen.getByText('Primary Single Point of Contact (SPOC)')).toBeInTheDocument()
    expect(screen.getByText(/Payout Split Structure|Commercial Commission Structure/i)).toBeInTheDocument()
    expect(screen.getByText('Total Orders')).toBeInTheDocument()
    expect(screen.getByText('142')).toBeInTheDocument()
    expect(screen.getByText('Active In-Flight Trips')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()

    // Close drawer
    const closeDrawerBtn = screen.getByRole('button', { name: /Close drawer/i })
    await user.click(closeDrawerBtn)

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Close drawer/i })).not.toBeInTheDocument()
    })
  })

  it('displays exact error message returned from backend on status 400 failure', async () => {
    const user = userEvent.setup()

    server.use(
      http.post(COMPANY_ENDPOINTS.COMPANIES, () => {
        return HttpResponse.json(
          {
            success: false,
            statusCode: 400,
            error: {
              code: 'GSTIN_STATE_MISMATCH',
              message: 'GSTIN state code 29 does not match billing address state Karnataka (KA)',
            },
          },
          { status: 400 }
        )
      })
    )

    renderApp('/companies')

    const onboardBtn = await screen.findByRole('button', { name: /Onboard Partner/i })
    await user.click(onboardBtn)

    await user.type(screen.getByLabelText(/Corporate Legal Name/i), 'State Mismatch Ltd')
    await user.type(screen.getByLabelText(/GSTIN \(15 Characters\)/i), '29ABCDE1234F1Z5')
    await user.type(screen.getByLabelText(/Billing Address/i), 'MG Road, Bangalore')
    await user.type(screen.getByLabelText(/SPOC Full Name/i), 'Rajiv Kumar')
    await user.type(screen.getByLabelText(/SPOC Work Email/i), 'rajiv@statemismatch.com')
    await user.type(screen.getByLabelText(/Phone Number/i), '9876543210')

    const nextBtn = screen.getByRole('button', { name: /Next: Configure Split/i })
    await user.click(nextBtn)

    const submitBtn = screen.getByRole('button', { name: /Complete Onboarding/i })
    await user.click(submitBtn)

    // Asserts exact backend 400 error message appears
    expect(
      await screen.findByText('GSTIN state code 29 does not match billing address state Karnataka (KA)')
    ).toBeInTheDocument()
  }, 15000)
})
