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
    expect(screen.getByText('INVITED')).toBeInTheDocument()
    expect(screen.getByText('SUSPENDED')).toBeInTheDocument()

    // Table rows
    expect(await screen.findByText('Metro Retail Pvt Ltd')).toBeInTheDocument()
    expect(screen.queryByText('29ABCDE1234F1Z5')).not.toBeInTheDocument()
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
    const statusSelect = screen.getByLabelText(/Filter by status/i)
    await user.selectOptions(statusSelect, 'SUSPENDED')

    await waitFor(() => {
      expect(screen.getByText('Zenith Logistics India')).toBeInTheDocument()
      expect(screen.queryByText('Metro Retail Pvt Ltd')).not.toBeInTheDocument()
    })

    // Restore to All Partners
    await user.selectOptions(statusSelect, 'ALL')

    await waitFor(() => {
      expect(screen.getByText('Metro Retail Pvt Ltd')).toBeInTheDocument()
      expect(screen.getByText('Zenith Logistics India')).toBeInTheDocument()
    })

    // Verify newly created pending company renders as Invited (not Suspended)
    server.use(
      http.get(COMPANY_ENDPOINTS.COMPANIES, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            items: [
              {
                id: 'cmp_pending_1',
                companyName: 'New Pending Logistics',
                contactPerson: 'Sam',
                contactEmail: 'sam@pending.com',
                contactPhone: '+919876543210',
                address: 'Kochi',
                driverSplitPercent: 70,
                companySplitPercent: 30,
                isActive: false,
                isSuspended: false,
                mustChangePassword: true,
                createdAt: new Date().toISOString(),
              },
            ],
            pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
          },
        })
      })
    )
    await user.selectOptions(screen.getByLabelText(/Filter by status/i), 'PENDING')
    expect(await screen.findByText('New Pending Logistics')).toBeInTheDocument()
    const pendingCard = screen.getByTestId('company-card-cmp_pending_1')
    expect(within(pendingCard).getByText(/Invited/i)).toBeInTheDocument()
    expect(within(pendingCard).queryByText(/Pending Login/i)).not.toBeInTheDocument()
    expect(within(pendingCard).queryByText(/Suspended/i)).not.toBeInTheDocument()
  })

  it('renders onboarding form without GSTN input and validates remaining required fields', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    const onboardBtn = await screen.findByRole('button', { name: /Onboard Partner/i })
    await user.click(onboardBtn)

    expect(await screen.findByText('Onboard Corporate Partner')).toBeInTheDocument()

    // Assert GSTN / GSTIN input is NOT present in the modal
    const modal = screen.getByRole('dialog')
    expect(within(modal).queryByLabelText(/GSTIN|GSTN/i)).not.toBeInTheDocument()
    expect(within(modal).queryByText(/GSTIN|GSTN/i)).not.toBeInTheDocument()

    // Try clicking next with empty fields
    const nextBtn = screen.getByRole('button', { name: /Next: Credit & Regions/i })
    await user.click(nextBtn)

    // Should stay on Step 1 and show field validation errors
    expect(await screen.findByText('Company name must be at least 2 characters')).toBeInTheDocument()
    expect(screen.getByText('Billing address must be at least 5 characters')).toBeInTheDocument()
    expect(screen.getByText('SPOC name must be at least 2 characters')).toBeInTheDocument()
  }, 15000)

  it('US-012: displays exact 409 error message when corporate email already exists', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    const onboardBtn = await screen.findByRole('button', { name: /Onboard Partner/i })
    await user.click(onboardBtn)

    // Fill valid details with duplicate email
    await user.type(screen.getByLabelText(/Corporate Legal Name/i), 'Duplicate Partner Ltd')
    await user.type(screen.getByLabelText(/Billing Address/i), 'MG Road, Bangalore 560001')
    await user.type(screen.getByLabelText(/SPOC Full Name/i), 'Vikram Malhotra')
    await user.type(screen.getByLabelText(/SPOC Work Email/i), 'ops@metroretail.com') // already in mock DB
    await user.type(screen.getByLabelText(/Phone Number/i), '9876543201')

    const nextBtn = screen.getByRole('button', { name: /Next: Credit & Regions/i })
    await user.click(nextBtn)

    // Moved to Step 2
    expect(await screen.findByText(/Initial Revolving Credit Limit/i)).toBeInTheDocument()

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
    await user.type(screen.getByLabelText(/Billing Address/i), 'Whitefield Tech Park, Bangalore 560066')
    await user.type(screen.getByLabelText(/SPOC Full Name/i), 'Sameer Verma')
    await user.type(screen.getByLabelText(/SPOC Work Email/i), 'sameer@bigbasket.com')
    await user.type(screen.getByLabelText(/Phone Number/i), '9812349999')

    const nextBtn = screen.getByRole('button', { name: /Next: Credit & Regions/i })
    await user.click(nextBtn)

    // Step 2 shows credit limit, regions & optional custom rate card
    expect(await screen.findByText(/Initial Revolving Credit Limit/i)).toBeInTheDocument()
    const step2Dialog = screen.getByRole('dialog')
    expect(within(step2Dialog).getByText('Operating Regions')).toBeInTheDocument()

    const submitBtn = screen.getByRole('button', { name: /Complete Onboarding/i })
    await user.click(submitBtn)

    // Modal closes and new company appears in list
    expect(await screen.findByText('BigBasket Retail Corp')).toBeInTheDocument()
  }, 15000)

  it('US-013: prevents editing immutable details (name, address, number, email) and allows configuring notes and price chart', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    expect(await screen.findByText('Metro Retail Pvt Ltd')).toBeInTheDocument()

    // Click row action for Metro Retail
    const metroRow = screen.getByText('Metro Retail Pvt Ltd').closest('[data-testid^="company-card"]')! as HTMLElement
    await user.click(within(metroRow).getByRole('button', { name: /Actions for Metro Retail Pvt Ltd/i }))
    const editBtn = within(metroRow).getByRole('menuitem', { name: /Edit Profile/i })
    await user.click(editBtn)

    expect(await screen.findByRole('heading', { name: /Edit Corporate Partner Profile/i })).toBeInTheDocument()

    // Verify company identity details are not present as editable inputs in edit modal
    expect(screen.queryByLabelText(/Corporate Legal Name/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Billing Address/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/SPOC Work Email/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Phone Number/i)).not.toBeInTheDocument()

    // Verify Rate Chart section is present
    expect(screen.getByText('Client Rate Chart')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Configure Rate Chart/i })).toBeInTheDocument()

    // Operational Notes can be updated
    const notesInput = screen.getByLabelText(/Operational Notes/i)
    await user.clear(notesInput)
    await user.type(notesInput, 'Priority dispatch for peak delivery hours')

    const saveBtn = screen.getByRole('button', { name: /Save Changes/i })
    await user.click(saveBtn)

    // Modal closes
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Edit Corporate Partner Profile/i })).not.toBeInTheDocument()
    })
  })

  it('US-014: suspends corporate account with impact notice and mandatory reason, preserving active trips', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    expect(await screen.findByText('Metro Retail Pvt Ltd')).toBeInTheDocument()

    const metroRow = screen.getByText('Metro Retail Pvt Ltd').closest('[data-testid^="company-card"]')! as HTMLElement
    await user.click(within(metroRow).getByRole('button', { name: /Actions for Metro Retail Pvt Ltd/i }))
    const suspendBtn = within(metroRow).getByRole('menuitem', { name: /Suspend Account/i })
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
    await user.click(within(zenithRow).getByRole('button', { name: /Actions for Zenith Logistics India/i }))
    const reactivateBtn = within(zenithRow).getByRole('menuitem', { name: /Reactivate Account/i })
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

  it('does not render payout split controls on company listing cards or detail drawer', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    expect(await screen.findByText('Metro Retail Pvt Ltd')).toBeInTheDocument()

    // payout split is omitted on company cards
    const metroRow = screen.getByText('Metro Retail Pvt Ltd').closest('[data-testid^="company-card"]')! as HTMLElement
    expect(within(metroRow).queryByText(/Payout Split/i)).not.toBeInTheDocument()
    expect(
      within(metroRow).queryByRole('button', { name: /Configure Payout Split|Configure Commission/i })
    ).not.toBeInTheDocument()

    // payout split is omitted inside detail drawer
    await user.click(screen.getByText('Metro Retail Pvt Ltd'))
    expect(await screen.findByRole('heading', { name: 'Metro Retail Pvt Ltd' })).toBeInTheDocument()
    expect(screen.queryByText(/Payout Split Structure|Commercial Commission Structure/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Payout Split/i })).not.toBeInTheDocument()
  })

  it('opens 360 detail page when clicking on a company row and navigates back', async () => {
    const user = userEvent.setup()
    renderApp('/companies')

    expect(await screen.findByText('Metro Retail Pvt Ltd')).toBeInTheDocument()

    // Click company row
    const metroRow = screen.getByText('Metro Retail Pvt Ltd')
    await user.click(metroRow)

    // Detail page renders
    expect(await screen.findByRole('heading', { name: 'Metro Retail Pvt Ltd' })).toBeInTheDocument()
    expect(screen.getByText('Corporate Billing Information')).toBeInTheDocument()
    expect(screen.queryByText('GSTIN')).not.toBeInTheDocument()
    expect(screen.getByText('Primary Contact')).toBeInTheDocument()
    expect(screen.getByText('Total Orders')).toBeInTheDocument()
    expect(screen.getByText('Active In-Flight Trips')).toBeInTheDocument()

    // Navigate back to companies list
    const backBtn = screen.getByRole('button', { name: /Back to Companies/i })
    await user.click(backBtn)

    expect(await screen.findByRole('button', { name: /Onboard Partner/i })).toBeInTheDocument()
  })

  it('displays exact error message returned from backend on status 400 failure', async () => {
    const user = userEvent.setup()

    server.use(
      http.post(COMPANY_ENDPOINTS.ADMIN_COMPANIES, () => {
        return HttpResponse.json(
          {
            success: false,
            statusCode: 400,
            error: {
              code: 'DOMAIN_REJECTED',
              message: 'Corporate email domain is blocked by security policy',
            },
          },
          { status: 400 }
        )
      })
    )

    renderApp('/companies')

    const onboardBtn = await screen.findByRole('button', { name: /Onboard Partner/i })
    await user.click(onboardBtn)

    await user.type(screen.getByLabelText(/Corporate Legal Name/i), 'Domain Blocked Ltd')
    await user.type(screen.getByLabelText(/Billing Address/i), 'MG Road, Bangalore')
    await user.type(screen.getByLabelText(/SPOC Full Name/i), 'Rajiv Kumar')
    await user.type(screen.getByLabelText(/SPOC Work Email/i), 'rajiv@blockeddomain.com')
    await user.type(screen.getByLabelText(/Phone Number/i), '9876543210')

    const nextBtn = screen.getByRole('button', { name: /Next: Credit & Regions/i })
    await user.click(nextBtn)

    const submitBtn = screen.getByRole('button', { name: /Complete Onboarding/i })
    await user.click(submitBtn)

    // Asserts exact backend 400 error message appears
    expect(
      await screen.findByText('Corporate email domain is blocked by security policy')
    ).toBeInTheDocument()
  }, 15000)

  it('submits company creation to POST /api/v1/staff/companies with creditLimit, regionIds and without GSTN or splits', async () => {
    const user = userEvent.setup()
    let capturedRequest: Request | null = null
    let capturedBody: Record<string, unknown> | null = null

    server.use(
      http.post(COMPANY_ENDPOINTS.ADMIN_COMPANIES, async ({ request }) => {
        capturedRequest = request.clone()
        capturedBody = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          status: 'success',
          data: {
            id: 'cmp_test_123',
            companyName: capturedBody.companyName,
            address: capturedBody.address,
            contactPerson: capturedBody.contactPerson,
            contactEmail: capturedBody.contactEmail,
            contactPhone: capturedBody.contactPhone,
            credit: {
              creditLimit: Number(capturedBody.creditLimit ?? 0),
              usedCredit: 0,
              reservedCredit: 0,
              availableCredit: Number(capturedBody.creditLimit ?? 0),
              isCreditExceeded: false,
            },
            notes: capturedBody.notes,
          },
        }, { status: 201 })
      })
    )

    renderApp('/companies')

    const onboardBtn = await screen.findByRole('button', { name: /Onboard Partner/i })
    await user.click(onboardBtn)

    // Verify form renders without GSTN input
    const modal = screen.getByRole('dialog')
    expect(within(modal).queryByLabelText(/GSTIN|GSTN/i)).not.toBeInTheDocument()

    // Fill form with test data including notes
    await user.type(screen.getByLabelText(/Corporate Legal Name/i), 'Apex Logistics')
    await user.type(screen.getByLabelText(/Billing Address/i), '12 MG Road, Bengaluru, Karnataka')
    await user.type(screen.getByLabelText(/SPOC Full Name/i), 'Ravi Kumar')
    await user.type(screen.getByLabelText(/SPOC Work Email/i), 'ravi@apexlogistics.com')
    await user.type(screen.getByLabelText(/Phone Number/i), '9876543210')
    await user.type(screen.getByLabelText(/Operational \/ SLA Notes/i), 'Optional internal note')

    const nextBtn = screen.getByRole('button', { name: /Next: Credit & Regions/i })
    await user.click(nextBtn)

    // In step 2, click ₹1,50,000 preset
    const presetBtn = screen.getByRole('button', { name: /₹1,50,000/i })
    await user.click(presetBtn)

    const submitBtn = screen.getByRole('button', { name: /Complete Onboarding/i })
    await user.click(submitBtn)

    await waitFor(() => {
      expect(capturedRequest).not.toBeNull()
    })

    // 1. Verify endpoint is POST /api/v1/staff/companies
    expect(capturedRequest!.method).toBe('POST')
    const url = new URL(capturedRequest!.url)
    expect(url.pathname).toBe('/api/v1/staff/companies')

    // 2. Verify Phase 2 payload structure (no legacy splits or GSTN)
    expect(capturedBody).toEqual({
      companyName: 'Apex Logistics',
      contactPerson: 'Ravi Kumar',
      contactEmail: 'ravi@apexlogistics.com',
      contactPhone: '+919876543210',
      address: '12 MG Road, Bengaluru, Karnataka',
      notes: 'Optional internal note',
      creditLimit: 150000,
    })

    expect('driverSplitPercent' in capturedBody!).toBe(false)
    expect('companySplitPercent' in capturedBody!).toBe(false)
    expect('gstn' in capturedBody!).toBe(false)
    expect('gstin' in capturedBody!).toBe(false)
  }, 15000)

  it('omits notes field when left empty during company onboarding', async () => {
    const user = userEvent.setup()
    let capturedBody: Record<string, unknown> | null = null

    server.use(
      http.post(COMPANY_ENDPOINTS.ADMIN_COMPANIES, async ({ request }) => {
        capturedBody = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          status: 'success',
          data: {
            id: 'cmp_no_notes',
            companyName: capturedBody.companyName,
          },
        }, { status: 201 })
      })
    )

    renderApp('/companies')

    const onboardBtn = await screen.findByRole('button', { name: /Onboard Partner/i })
    await user.click(onboardBtn)

    await user.type(screen.getByLabelText(/Corporate Legal Name/i), 'Simple Fleet Pvt Ltd')
    await user.type(screen.getByLabelText(/Billing Address/i), 'Outer Ring Road, Bellandur, Bangalore')
    await user.type(screen.getByLabelText(/SPOC Full Name/i), 'Anita Rao')
    await user.type(screen.getByLabelText(/SPOC Work Email/i), 'anita@simplefleet.com')
    await user.type(screen.getByLabelText(/Phone Number/i), '9876543211')
    // Leave notes field completely empty

    const nextBtn = screen.getByRole('button', { name: /Next: Credit & Regions/i })
    await user.click(nextBtn)

    const submitBtn = screen.getByRole('button', { name: /Complete Onboarding/i })
    await user.click(submitBtn)

    await waitFor(() => {
      expect(capturedBody).not.toBeNull()
    })

    // Notes must not be included when left empty
    expect('notes' in capturedBody!).toBe(false)
    expect(capturedBody!.companyName).toBe('Simple Fleet Pvt Ltd')
    expect('gstn' in capturedBody!).toBe(false)
  }, 15000)

  it('opens company detail drawer on View click and fetches details from GET /api/v1/admin/companies/:id/details', async () => {
    const user = userEvent.setup()
    let capturedDetailsUrl: string | null = null

    server.use(
      http.get(`${COMPANY_ENDPOINTS.COMPANIES}/:id/details`, ({ request, params }) => {
        capturedDetailsUrl = request.url
        return HttpResponse.json({
          success: true,
          statusCode: 200,
          message: 'Company details retrieved successfully.',
          data: {
            company: {
              id: params.id as string,
              companyName: 'Apex Logistics Kerala',
              contactPerson: 'Fayas A.',
              contactEmail: 'fayas@apexlogistics.com',
              contactPhone: '+919876543210',
              address: 'Infopark Phase 2, Kochi',
              notes: 'Top tier VIP logistics account',
              driverSplitPercent: 70,
              companySplitPercent: 30,
              isActive: true,
              createdAt: '2026-10-14T10:00:00.000Z',
              updatedAt: '2026-10-14T12:00:00.000Z',
              billingAddress: 'Infopark Phase 2, Kochi',
              contactName: 'Fayas A.',
              contactNumber: '+919876543210',
              payoutSplit: {
                driverPercent: 70,
                companyPercent: 30,
              },
              totalOrders: 12,
              completedOrders: 8,
              rejectedOrders: 1,
              cancelledOrders: 2,
              totalTripAmount: 12500,
              averageTripAmount: 1562.5,
            },
          },
        })
      })
    )

    renderApp('/companies')

    // Find row and click View button
    const viewButtons = await screen.findAllByRole('button', { name: /^View$/i })
    expect(viewButtons.length).toBeGreaterThan(0)
    await user.click(viewButtons[0])

    // Verify endpoint was called
    await waitFor(() => {
      expect(capturedDetailsUrl).not.toBeNull()
      expect(capturedDetailsUrl).toContain('/details')
    })

    // Verify drawer contents
    expect(await screen.findByRole('heading', { name: 'Apex Logistics Kerala' })).toBeInTheDocument()
    expect(screen.getByText('Commercial Billed')).toBeInTheDocument()
    expect(screen.getByText(/12,500/)).toBeInTheDocument()
    expect(screen.getByText(/Avg.*1,562\.50\/trip/i)).toBeInTheDocument()

    expect(screen.queryByText('Fleet Roster')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Registered Fleet Vehicles' })).not.toBeInTheDocument()

    // Order distribution check
    expect(screen.getByText('Order Lifecycle Distribution')).toBeInTheDocument()
    expect(screen.getByText(/Top tier VIP logistics account/i)).toBeInTheDocument()
  })

  it('filters companies by regionId and updates company regionIds via EditCompanyModal', async () => {
    const user = userEvent.setup()
    let capturedListUrl: string | null = null
    let capturedPatchBody: Record<string, unknown> | null = null
    const regionUuid = '11111111-1111-4111-8111-111111111111'

    server.use(
      http.get('/api/v1/staff/regions', () => {
        return HttpResponse.json({
          success: true,
          data: {
            items: [{ id: regionUuid, name: 'Ernakulam', code: 'EKM_01', isActive: true }],
            pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
          },
        })
      }),
      http.get(COMPANY_ENDPOINTS.COMPANIES, ({ request }) => {
        capturedListUrl = request.url
        return HttpResponse.json({
          success: true,
          data: {
            items: [
              {
                id: 'cmp_reg_1',
                companyName: 'Metro Retail Pvt Ltd',
                contactPerson: 'Vikram',
                contactEmail: 'ops@metroretail.com',
                contactPhone: '9876543201',
                address: 'MG Road, Kochi',
                isActive: true,
                regionIds: [],
              },
            ],
            pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
          },
        })
      }),
      http.patch(`${COMPANY_ENDPOINTS.COMPANIES}/:id`, async ({ request, params }) => {
        capturedPatchBody = (await request.json()) as Record<string, unknown>
        return HttpResponse.json({
          success: true,
          data: {
            company: {
              id: params.id,
              companyName: 'Metro Retail Pvt Ltd',
              contactPerson: 'Vikram',
              contactEmail: 'ops@metroretail.com',
              contactPhone: '9876543201',
              address: 'MG Road, Kochi',
              isActive: true,
              regionIds: capturedPatchBody.regionIds,
            },
          },
        })
      })
    )

    renderApp('/companies')

    const regionSelect = await screen.findByLabelText(/Filter by region/i)
    await user.selectOptions(regionSelect, regionUuid)

    await waitFor(() => {
      expect(capturedListUrl).toContain(`regionId=${regionUuid}`)
    })

    const metroRow = (await screen.findByText('Metro Retail Pvt Ltd')).closest('[data-testid^="company-card"]')! as HTMLElement
    await user.click(within(metroRow).getByRole('button', { name: /Actions for Metro Retail Pvt Ltd/i }))
    await user.click(within(metroRow).getByRole('menuitem', { name: /Edit Profile/i }))

    const eranakulamBtn = await screen.findByRole('button', { name: /Ernakulam/i })
    await user.click(eranakulamBtn)
    await user.click(screen.getByRole('button', { name: /Save Changes/i }))

    await waitFor(() => {
      expect(capturedPatchBody).toMatchObject({ regionIds: [regionUuid] })
    })
  }, 15000)

  it('hides Add Company, Edit Profile, and Suspend Account actions for ACCOUNTS role', async () => {
    useAuthStore.getState().setSession({
      accessToken: 'valid_accounts_token',
      expiresIn: 900,
      admin: {
        id: 'acc_001',
        email: 'accounts@hired.com',
        name: 'Bharath Accounts',
        role: 'ACCOUNTS',
        isSuperAdmin: false,
      },
    })

    renderApp('/companies')

    const viewButtons = await screen.findAllByRole('button', { name: /^View$/i })
    expect(viewButtons.length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Onboard Partner|Add Company/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit Profile/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Suspend Account|Reactivate Account/i })).not.toBeInTheDocument()
  })
})
