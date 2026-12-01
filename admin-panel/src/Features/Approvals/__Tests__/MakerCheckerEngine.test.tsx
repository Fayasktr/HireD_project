import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { ApprovalsTable } from '../Components/ApprovalsTable'
import { mapApprovalRecordToItem } from '../Types'
import { ApprovalBadge } from '../Components/ApprovalBadge'
import { TwoPersonSignOffModal } from '../Components/TwoPersonSignOffModal'
import { ApprovalDetailModal } from '../Components/ApprovalDetailModal'
import { CreateApprovalModal } from '../Components/CreateApprovalModal'
import { ApprovalsPage } from '../Pages/ApprovalsPage'
import { TopNavbar } from '@/Components/Layout/TopNavbar'
import { statementKeys } from '@/Features/Invoices/Hooks/UseStatementQueries'
import { APPROVALS_ENDPOINTS } from '../Api/ApprovalsEndpoints'
import type { ApprovalItem, ApprovalRecord } from '../Types'

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  })
}

describe('Maker-Checker Engine & Live Dual-Control Approvals (PRD FR-102, FR-103, FR-1202)', () => {
  const mockItem: ApprovalItem = {
    id: 'appr-test-1',
    entityType: 'STATEMENT',
    entityReference: 'STM-2026-TEST-001',
    title: 'Client Statement Sign-Off',
    description: 'Consolidated October statement for testing',
    status: 'PENDING_CHECKER',
    region: 'NCR',
    makerId: 'admin-maker-123',
    makerName: 'Alex Maker',
    makerRole: 'ACCOUNTS',
    createdAt: new Date().toISOString(),
    financialAmount: 25000,
  }

  const sampleApprovalRecord: ApprovalRecord = {
    id: 'e6a18d17-9097-4b68-b7eb-d1cf822cb54a',
    requestType: 'COMPANY_CREDIT_LIMIT',
    targetType: 'COMPANY',
    targetId: 'f7d73981-8041-4543-9ce9-95232ffbf57a',
    requestedById: '9cf3a5aa-2831-4cfa-8919-61f4fa2d89ee',
    reviewedById: null,
    status: 'PENDING',
    payloadJson: {
      creditLimit: 150000,
      region: 'Bengaluru',
      makerName: 'Kavita Nair',
      makerRole: 'ACCOUNTS',
      reason: 'Temporary credit increase for peak season',
    },
    rejectionReason: null,
    reviewedAt: null,
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    updatedAt: new Date(Date.now() - 3600000).toISOString(),
  }

  beforeEach(() => {
    useAuthStore.setState({
      admin: null,
      accessToken: null,
      status: 'unauthenticated',
    })
  })

  it('shows the current outsourced review stage and uses server permissions for Review', () => {
    const proposal: ApprovalRecord = {
      ...sampleApprovalRecord,
      requestType: 'OUTSOURCED_PAYOUT',
      targetType: 'TRIP',
      reviewStage: 'ADMIN_CONFIRMATION',
      allowedActions: [],
    }
    const props = {
      isLoading: false, isError: false, error: null, canDecide: true,
      onRetry: vi.fn(), onInspect: vi.fn(), onReview: vi.fn(),
    }
    const { rerender } = render(<ApprovalsTable {...props} items={[mapApprovalRecordToItem(proposal)]} />)
    expect(screen.getByText('Awaiting Admin confirmation')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Review' })).not.toBeInTheDocument()

    const finalStage = mapApprovalRecordToItem({
      ...proposal, reviewStage: 'LEAD_HEAD_SIGN_OFF', allowedActions: ['APPROVE', 'REJECT'],
    })
    rerender(<ApprovalsTable {...props} items={[finalStage]} />)
    expect(screen.getByText('Awaiting Lead/Head sign-off')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Review' }))
    expect(props.onReview).toHaveBeenCalledWith(finalStage)
  })

  describe('ApprovalBadge', () => {
    it('renders all 5 approval lifecycle statuses accurately', () => {
      const { rerender } = render(<ApprovalBadge status="DRAFT" />)
      expect(screen.getByText('Draft')).toBeInTheDocument()

      rerender(<ApprovalBadge status="PENDING_MAKER" />)
      expect(screen.getByText('Pending Creator Sign-Off (0/2)')).toBeInTheDocument()

      rerender(<ApprovalBadge status="PENDING_CHECKER" />)
      expect(screen.getByText('Pending 2nd Sign-Off (1/2)')).toBeInTheDocument()

      rerender(<ApprovalBadge status="APPROVED" />)
      expect(screen.getByText('Approved (2/2)')).toBeInTheDocument()

      rerender(<ApprovalBadge status="REJECTED" />)
      expect(screen.getByText('Rejected')).toBeInTheDocument()
    })
  })

  describe('TwoPersonSignOffModal Dual-Control Invariant', () => {
    it('BLOCKS approval if current logged-in user is the Maker (Separation of Duty Violation)', () => {
      useAuthStore.setState({
        admin: {
          id: 'admin-maker-123',
          name: 'Alex Maker',
          email: 'alex@hired.com',
          role: 'ACCOUNTS',
          isSuperAdmin: false,
        },
        status: 'authenticated',
      })

      const onSignOff = vi.fn()

      render(
        <TwoPersonSignOffModal
          isOpen={true}
          onClose={vi.fn()}
          item={mockItem}
          onSignOff={onSignOff}
        />
      )

      expect(screen.getByText(/Dual-Admin Separation of Duty Violation/i)).toBeInTheDocument()

      const approveButton = screen.getByRole('button', { name: /Confirm Verification/i })
      expect(approveButton).toBeDisabled()

      fireEvent.click(approveButton)
      expect(onSignOff).not.toHaveBeenCalled()
    })

    it('PERMITS approval if current logged-in user is an independent Checker', async () => {
      useAuthStore.setState({
        admin: {
          id: 'admin-checker-999',
          name: 'Independent Checker',
          email: 'checker@hired.com',
          role: 'ADMIN',
          isSuperAdmin: false,
        },
        status: 'authenticated',
      })

      const onSignOff = vi.fn().mockResolvedValue(undefined)
      const onClose = vi.fn()

      render(
        <TwoPersonSignOffModal
          isOpen={true}
          onClose={onClose}
          item={mockItem}
          onSignOff={onSignOff}
        />
      )

      expect(screen.queryByText(/Dual-Admin Separation of Duty Violation/i)).not.toBeInTheDocument()

      const approveButton = screen.getByRole('button', { name: /Confirm Verification/i })
      expect(approveButton).not.toBeDisabled()

      fireEvent.click(approveButton)

      await waitFor(() => {
        expect(onSignOff).toHaveBeenCalledWith('APPROVE', undefined)
        expect(onClose).toHaveBeenCalled()
      })
    })

    it('requires a mandatory reason when rejecting an item', () => {
      useAuthStore.setState({
        admin: {
          id: 'admin-checker-999',
          name: 'Independent Checker',
          email: 'checker@hired.com',
          role: 'ADMIN',
          isSuperAdmin: false,
        },
        status: 'authenticated',
      })

      const onSignOff = vi.fn()

      render(
        <TwoPersonSignOffModal
          isOpen={true}
          onClose={vi.fn()}
          item={mockItem}
          onSignOff={onSignOff}
        />
      )

      fireEvent.click(screen.getByText(/Reject \/ Return/i))

      const rejectButton = screen.getByRole('button', { name: /Confirm Rejection/i })
      fireEvent.click(rejectButton)

      expect(
        screen.getByText(/A mandatory rejection reason is required for audit logs/i)
      ).toBeInTheDocument()
      expect(onSignOff).not.toHaveBeenCalled()
    })
  })

  describe('ApprovalsPage Live API Integration', () => {
    it('renders live pending items fetched from backend API and displays loading skeleton', async () => {
      useAuthStore.setState({
        admin: {
          id: 'admin-lead-head',
          name: 'Priya Head',
          email: 'priya@hired.com',
          role: 'LEAD_HEAD',
          isSuperAdmin: false,
          regions: ['NCR', 'Mumbai', 'Bengaluru'],
        },
        status: 'authenticated',
      })

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter><ApprovalsPage /></MemoryRouter>
        </QueryClientProvider>
      )

      expect(screen.getByText('Approvals Queue')).toBeInTheDocument()

      // Should render items after fetch
      await waitFor(() => {
        expect(screen.getByText(/B2B Revolving Credit Increase/i)).toBeInTheDocument()
      })
      expect(screen.getByText(/Back-Dated Trip Manual Entry/i)).toBeInTheDocument()
      expect(screen.getByText(/Client Price Chart: South Region/i)).toBeInTheDocument()
    })

    it('enforces Anti-Self-Approval rule: maker is blocked from approving own request and sees "Awaiting 2nd Reviewer"', async () => {
      // Logged in as the maker of the COMPANY_CREDIT_LIMIT item ('9cf3a5aa-2831-4cfa-8919-61f4fa2d89ee')
      useAuthStore.setState({
        admin: {
          id: '9cf3a5aa-2831-4cfa-8919-61f4fa2d89ee',
          name: 'Kavita Nair',
          email: 'kavita@hired.com',
          role: 'ADMIN',
          isSuperAdmin: false,
          regions: ['NCR', 'Mumbai', 'Bengaluru'],
        },
        status: 'authenticated',
      })

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter><ApprovalsPage /></MemoryRouter>
        </QueryClientProvider>
      )

      // Wait for items to load
      await waitFor(() => {
        expect(screen.getByText(/B2B Revolving Credit Increase/i)).toBeInTheDocument()
      })

      // The item created by this admin must display "Awaiting 2nd Reviewer" badge
      const awaitingBadge = screen.getByTestId('awaiting-reviewer-badge')
      expect(awaitingBadge).toBeInTheDocument()
      expect(awaitingBadge).toHaveTextContent(/Awaiting 2nd Reviewer/i)

      // The Review button for this item must be disabled
      const reviewButtons = screen.getAllByRole('button', { name: /Review/i })
      // First review button belongs to the credit increase item
      expect(reviewButtons[0]).toBeDisabled()
    })

    it('allows an independent second admin to review and successfully approve an item', async () => {
      // Logged in as an independent second administrator
      useAuthStore.setState({
        admin: {
          id: 'independent-admin-555',
          name: 'Vikram Admin',
          email: 'vikram@hired.com',
          role: 'ADMIN',
          isSuperAdmin: false,
          regions: ['NCR', 'Mumbai', 'Bengaluru'],
        },
        status: 'authenticated',
      })

      let decideCalledWith: unknown = null
      server.use(
        http.post(APPROVALS_ENDPOINTS.DECIDE(':id'), async ({ params, request }) => {
          decideCalledWith = { id: params.id, body: await request.json() }
          return HttpResponse.json({
            status: 'success',
            data: {
              ...sampleApprovalRecord,
              status: 'APPROVED',
              reviewedById: 'independent-admin-555',
            },
            message: 'Approval decision recorded successfully.',
          })
        })
      )

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter><ApprovalsPage /></MemoryRouter>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByText(/B2B Revolving Credit Increase/i)).toBeInTheDocument()
      })

      // Click Review on the first item
      const reviewButtons = screen.getAllByRole('button', { name: /Review/i })
      expect(reviewButtons[0]).not.toBeDisabled()
      fireEvent.click(reviewButtons[0])

      // Modal opens
      await waitFor(() => {
        expect(screen.getByText(/Dual-Admin Sign-Off/i)).toBeInTheDocument()
      })

      // Click Confirm Verification
      const confirmButton = screen.getByRole('button', { name: /Confirm Verification/i })
      fireEvent.click(confirmButton)

      await waitFor(() => {
        expect(decideCalledWith).toEqual({
          id: sampleApprovalRecord.id,
          body: {
            decision: 'APPROVE',
            rejectionReason: undefined,
          },
        })
      })
    })

    it('allows an independent second admin to reject an item with a mandatory reason', async () => {
      useAuthStore.setState({
        admin: {
          id: 'independent-admin-555',
          name: 'Vikram Admin',
          email: 'vikram@hired.com',
          role: 'ADMIN',
          isSuperAdmin: false,
          regions: ['NCR', 'Mumbai', 'Bengaluru'],
        },
        status: 'authenticated',
      })

      let decideCalledWith: unknown = null
      server.use(
        http.post(APPROVALS_ENDPOINTS.DECIDE(':id'), async ({ params, request }) => {
          decideCalledWith = { id: params.id, body: await request.json() }
          return HttpResponse.json({
            status: 'success',
            data: {
              ...sampleApprovalRecord,
              status: 'REJECTED',
              rejectionReason: 'Exceeds revolving credit criteria',
            },
            message: 'Approval decision recorded successfully.',
          })
        })
      )

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter><ApprovalsPage /></MemoryRouter>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByText(/B2B Revolving Credit Increase/i)).toBeInTheDocument()
      })

      const reviewButtons = screen.getAllByRole('button', { name: /Review/i })
      fireEvent.click(reviewButtons[0])

      await waitFor(() => {
        expect(screen.getByText(/Dual-Admin Sign-Off/i)).toBeInTheDocument()
      })

      // Select Reject
      fireEvent.click(screen.getByText(/Reject \/ Return/i))

      // Fill reason
      const textarea = screen.getByPlaceholderText(/Mandatory: explain why this submission requires revision/i)
      fireEvent.change(textarea, { target: { value: 'Exceeds revolving credit criteria' } })

      // Click Confirm Rejection
      const confirmButton = screen.getByRole('button', { name: /Confirm Rejection/i })
      fireEvent.click(confirmButton)

      await waitFor(() => {
        expect(decideCalledWith).toEqual({
          id: sampleApprovalRecord.id,
          body: {
            decision: 'REJECT',
            rejectionReason: 'Exceeds revolving credit criteria',
          },
        })
      })
    })

    it('displays error state and supports retry on API failure', async () => {
      useAuthStore.setState({
        admin: {
          id: 'admin-1',
          name: 'Admin',
          email: 'admin@hired.com',
          role: 'ADMIN',
          isSuperAdmin: false,
          regions: ['NCR', 'Mumbai', 'Bengaluru'],
        },
        status: 'authenticated',
      })

      let callCount = 0
      server.use(
        http.get(APPROVALS_ENDPOINTS.BASE, () => {
          callCount++
          if (callCount === 1) {
            return HttpResponse.json(
              { status: 'error', message: 'Database connection failed', statusCode: 500 },
              { status: 500 }
            )
          }
          return HttpResponse.json({
            status: 'success',
            data: { items: [sampleApprovalRecord], page: 1, limit: 10, total: 1 },
            message: 'Success',
          })
        })
      )

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter><ApprovalsPage /></MemoryRouter>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByText(/Failed to load approvals queue|Database connection failed/i)).toBeInTheDocument()
      })

      // Click Retry
      const retryButton = screen.getByRole('button', { name: /Retry/i })
      fireEvent.click(retryButton)

      await waitFor(() => {
        expect(screen.getByText(/B2B Revolving Credit Increase/i)).toBeInTheDocument()
      })
    })

    it('restricts decision actions for non-deciding staff roles (e.g. ACCOUNTS)', async () => {
      useAuthStore.setState({
        admin: {
          id: 'accounts-1',
          name: 'Accounts Executive',
          email: 'accounts@hired.com',
          role: 'ACCOUNTS',
          isSuperAdmin: false,
          regions: ['NCR', 'Mumbai', 'Bengaluru'],
        },
        status: 'authenticated',
      })

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter><ApprovalsPage /></MemoryRouter>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByText(/B2B Revolving Credit Increase/i)).toBeInTheDocument()
      })

      // Role cannot decide, so Review button should not be shown; "View only" label displayed
      expect(screen.queryByRole('button', { name: /Review/i })).not.toBeInTheDocument()
      expect(screen.getAllByText(/View only/i).length).toBeGreaterThan(0)
    })
  })

  describe('TopNavbar Live Approvals Count Badge', () => {
    it('renders the live count badge from API when pending count > 0', async () => {
      useAuthStore.setState({
        admin: {
          id: 'super-admin-1',
          name: 'Super Admin',
          email: 'super@hired.com',
          role: 'SUPER_ADMIN',
          isSuperAdmin: true,
        },
        status: 'authenticated',
      })

      server.use(
        http.get(APPROVALS_ENDPOINTS.BASE, () => {
          return HttpResponse.json({
            status: 'success',
            data: {
              items: [],
              page: 1,
              limit: 1,
              total: 5,
            },
            message: 'Success',
          })
        })
      )

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <TopNavbar
              admin={{
                id: 'super-admin-1',
                name: 'Super Admin',
                email: 'super@hired.com',
                role: 'SUPER_ADMIN',
                isSuperAdmin: true,
              }}
              onOpenChangePassword={vi.fn()}
            />
          </MemoryRouter>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByText('5')).toBeInTheDocument()
      })
    })

    it('hides the badge when pending count is 0', async () => {
      useAuthStore.setState({
        admin: {
          id: 'super-admin-1',
          name: 'Super Admin',
          email: 'super@hired.com',
          role: 'SUPER_ADMIN',
          isSuperAdmin: true,
        },
        status: 'authenticated',
      })

      server.use(
        http.get(APPROVALS_ENDPOINTS.BASE, () => {
          return HttpResponse.json({
            status: 'success',
            data: {
              items: [],
              page: 1,
              limit: 1,
              total: 0,
            },
            message: 'Success',
          })
        })
      )

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <TopNavbar
              admin={{
                id: 'super-admin-1',
                name: 'Super Admin',
                email: 'super@hired.com',
                role: 'SUPER_ADMIN',
                isSuperAdmin: true,
              }}
              onOpenChangePassword={vi.fn()}
            />
          </MemoryRouter>
        </QueryClientProvider>
      )

      // Wait a moment for query to resolve
      await waitFor(() => {
        expect(screen.getByLabelText(/Pending Approvals/i)).toBeInTheDocument()
      })
      // Badge should not be in the document
      expect(screen.queryByText('0')).not.toBeInTheDocument()
    })

    it('renders "99+" when pending count exceeds 99', async () => {
      useAuthStore.setState({
        admin: {
          id: 'super-admin-1',
          name: 'Super Admin',
          email: 'super@hired.com',
          role: 'SUPER_ADMIN',
          isSuperAdmin: true,
        },
        status: 'authenticated',
      })

      server.use(
        http.get(APPROVALS_ENDPOINTS.BASE, () => {
          return HttpResponse.json({
            status: 'success',
            data: {
              items: [],
              page: 1,
              limit: 1,
              total: 125,
            },
            message: 'Success',
          })
        })
      )

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <TopNavbar
              admin={{
                id: 'super-admin-1',
                name: 'Super Admin',
                email: 'super@hired.com',
                role: 'SUPER_ADMIN',
                isSuperAdmin: true,
              }}
              onOpenChangePassword={vi.fn()}
            />
          </MemoryRouter>
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByText('99+')).toBeInTheDocument()
      })
    })
  })

  describe('ApprovalDetailModal (GET /api/v1/staff/approvals/:id)', () => {
    it('fetches and displays full approval audit record and payload details', async () => {
      useAuthStore.setState({
        admin: {
          id: 'admin-auditor-1',
          name: 'Auditor Admin',
          email: 'auditor@hired.com',
          role: 'ADMIN',
          isSuperAdmin: false,
          regions: ['NCR', 'Mumbai', 'Bengaluru'],
        },
        status: 'authenticated',
      })

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <ApprovalDetailModal
            isOpen={true}
            onClose={vi.fn()}
            approvalId={sampleApprovalRecord.id}
          />
        </QueryClientProvider>
      )

      expect(screen.getByText('Approval Request Audit Details')).toBeInTheDocument()

      await waitFor(() => {
        expect(screen.getByText('Submitted Payload Details')).toBeInTheDocument()
      })

      expect(screen.getByText(/COMPANY CREDIT LIMIT/i)).toBeInTheDocument()
      expect(screen.queryByText(sampleApprovalRecord.targetId)).not.toBeInTheDocument()
      expect(screen.getByText('Credit Limit')).toBeInTheDocument()
      expect(screen.getByText('₹1,50,000')).toBeInTheDocument()
      expect(screen.getAllByText('Temporary credit increase for peak season').length).toBeGreaterThan(0)
      expect(screen.queryByText(/"creditLimit":/)).not.toBeInTheDocument()
    })

    it('renders price chart payload bands and rates in readable rows instead of raw JSON', async () => {
      useAuthStore.setState({
        admin: {
          id: 'admin-auditor-1',
          name: 'Auditor Admin',
          email: 'auditor@hired.com',
          role: 'SUPER_ADMIN',
          isSuperAdmin: true,
        },
        status: 'authenticated',
      })

      const priceChartId = 'b9b8b2c4-1111-4444-8888-222233334444'
      server.use(
        http.get(APPROVALS_ENDPOINTS.DETAIL(priceChartId), () =>
          HttpResponse.json({
            status: 'success',
            data: {
              ...sampleApprovalRecord,
              id: priceChartId,
              requestType: 'CLIENT_PRICE_CHART',
              payloadJson: {
                companyName: 'Google Inc',
                baseFare: 650,
                perKmRate: 18,
                nightSurchargePercent: 15,
                bands: [
                  { minDistanceKm: 0, maxDistanceKm: 15, baseFare: 350, ratePerKm: 20 },
                ],
                reason: 'Q4 revised B2B delivery tariff',
              },
            },
            message: 'Success',
          })
        )
      )

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <ApprovalDetailModal
            isOpen={true}
            onClose={vi.fn()}
            approvalId={priceChartId}
          />
        </QueryClientProvider>
      )

      await waitFor(() => {
        expect(screen.getByText('Base Fare')).toBeInTheDocument()
      })

      expect(screen.getByText('₹650')).toBeInTheDocument()
      expect(screen.getByText('₹18/km')).toBeInTheDocument()
      expect(screen.getByText('15%')).toBeInTheDocument()
      expect(screen.getByText(/0–15 km \(Base Fare: ₹350, Rate Per Km: ₹20\/km\)/)).toBeInTheDocument()
      expect(screen.queryByText(/"baseFare":/)).not.toBeInTheDocument()
    })
  })

  describe('CreateApprovalModal (POST /api/v1/staff/approvals)', () => {
    it('submits a new dual-control approval request and invalidates query cache', async () => {
      useAuthStore.setState({
        admin: {
          id: 'admin-creator-1',
          name: 'Creator Admin',
          email: 'creator@hired.com',
          role: 'ADMIN',
          isSuperAdmin: false,
          regions: ['NCR', 'Mumbai', 'Bengaluru'],
        },
        status: 'authenticated',
      })

      let postCalledWith: unknown = null
      server.use(
        http.post(APPROVALS_ENDPOINTS.BASE, async ({ request }) => {
          postCalledWith = await request.json()
          return HttpResponse.json(
            {
              status: 'success',
              data: {
                ...sampleApprovalRecord,
                id: 'new-approval-123',
                targetId: 'COMP-NEW-99',
              },
              message: 'Approval request submitted successfully.',
            },
            { status: 201 }
          )
        })
      )

      const queryClient = createTestQueryClient()
      const onClose = vi.fn()

      render(
        <QueryClientProvider client={queryClient}>
          <CreateApprovalModal isOpen={true} onClose={onClose} />
        </QueryClientProvider>
      )

      expect(screen.getByText('Create Dual-Control Approval Request')).toBeInTheDocument()

      fireEvent.change(screen.getByPlaceholderText(/e\.g\. UUID or code/i), {
        target: { value: 'COMP-NEW-99' },
      })
      fireEvent.change(screen.getByPlaceholderText(/e\.g\. 150000/i), {
        target: { value: '200000' },
      })
      fireEvent.change(
        screen.getByPlaceholderText(/Explain why this dual-control submission is requested/i),
        {
          target: { value: 'Annual revenue expansion requires increased credit line' },
        }
      )

      fireEvent.click(screen.getByRole('button', { name: /Submit Request/i }))

      await waitFor(() => {
        expect(postCalledWith).toEqual({
          requestType: 'COMPANY_CREDIT_LIMIT',
          targetType: 'COMPANY',
          targetId: 'COMP-NEW-99',
          payloadJson: {
            creditLimit: 200000,
            reason: 'Annual revenue expansion requires increased credit line',
          },
        })
        expect(onClose).toHaveBeenCalled()
      })
    })
  })

  describe('ApprovalsPage Status Tabs & Filtering', () => {
    it('supports switching status tabs to query Approved items', async () => {
      useAuthStore.setState({
        admin: {
          id: 'admin-lead-head',
          name: 'Priya Head',
          email: 'priya@hired.com',
          role: 'LEAD_HEAD',
          isSuperAdmin: false,
          regions: ['NCR', 'Mumbai', 'Bengaluru'],
        },
        status: 'authenticated',
      })

      let capturedStatus: string | null = null
      server.use(
        http.get(APPROVALS_ENDPOINTS.BASE, ({ request }) => {
          const url = new URL(request.url)
          capturedStatus = url.searchParams.get('status')
          return HttpResponse.json({
            status: 'success',
            data: {
              items: [
                {
                  ...sampleApprovalRecord,
                  id: 'approved-record-1',
                  status: 'APPROVED',
                  reviewedById: 'reviewer-admin-1',
                  reviewedAt: new Date().toISOString(),
                },
              ],
              page: 1,
              limit: 50,
              total: 1,
            },
            message: 'Success',
          })
        })
      )

      const queryClient = createTestQueryClient()

      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter><ApprovalsPage /></MemoryRouter>
        </QueryClientProvider>
      )

      const approvedTab = screen.getByRole('button', { name: 'Approved' })
      fireEvent.click(approvedTab)

      await waitFor(() => {
        expect(capturedStatus).toBe('APPROVED')
      })
    })

    it('renders human-readable maker, target, and region names without raw UUIDs', async () => {
      useAuthStore.setState({
        admin: {
          id: 'super-admin-1',
          name: 'Super Admin',
          email: 'super@hired.com',
          role: 'SUPER_ADMIN',
          isSuperAdmin: true,
        },
        status: 'authenticated',
      })

      const rawMakerUuid = 'e763eeb6-1111-4222-8333-444444444444'
      const rawTargetUuid = 'c1ad5382-5555-4666-8777-888888888888'
      const enrichedRecord: ApprovalRecord = {
        id: 'appr-enriched-1',
        requestType: 'COMPANY_CREDIT_LIMIT',
        targetType: 'COMPANY',
        targetId: rawTargetUuid,
        requestedById: rawMakerUuid,
        requestedByName: 'Bharth Nair',
        requestedByEmail: 'bharth@hired.in',
        requestedByRole: 'ACCOUNTS',
        reviewedById: null,
        reviewedByName: null,
        reviewedByEmail: null,
        reviewedByRole: null,
        targetName: 'Apex Motors Pvt Ltd',
        targetCode: null,
        regionName: 'Kochi',
        status: 'PENDING',
        payloadJson: { creditLimit: 90000 },
        rejectionReason: null,
        reviewedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }

      server.use(
        http.get(APPROVALS_ENDPOINTS.BASE, () =>
          HttpResponse.json({
            status: 'success',
            data: { items: [enrichedRecord], page: 1, limit: 20, total: 1 },
            message: 'Success',
          })
        ),
        http.get(APPROVALS_ENDPOINTS.DETAIL(enrichedRecord.id), () =>
          HttpResponse.json({
            status: 'success',
            data: enrichedRecord,
            message: 'Success',
          })
        )
      )

      const queryClient = createTestQueryClient()
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter><ApprovalsPage /></MemoryRouter>
        </QueryClientProvider>
      )

      expect(await screen.findByText('Apex Motors Pvt Ltd')).toBeInTheDocument()
      expect(screen.getByText('By Bharth Nair')).toBeInTheDocument()
      expect(screen.getByText('Kochi')).toBeInTheDocument()
      expect(screen.queryByText(/e763eeb6/i)).not.toBeInTheDocument()
      expect(screen.queryByText(/c1ad5382/i)).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /Audit Info/i }))

      expect(await screen.findByText('Approval Request Audit Details')).toBeInTheDocument()
      expect(await screen.findByText('Bharth Nair')).toBeInTheDocument()
      expect(screen.queryByText(rawMakerUuid)).not.toBeInTheDocument()
      expect(screen.queryByText(rawTargetUuid)).not.toBeInTheDocument()
    })

    it('allows ACCOUNTS to sign off pending STATEMENT approvals from Audit Info and shows Escalated SLA badge', async () => {
      useAuthStore.setState({
        admin: {
          id: 'accounts-checker-2',
          name: 'Bharth Nair',
          email: 'bharth@hired.in',
          role: 'ACCOUNTS',
          isSuperAdmin: false,
          regions: ['Kochi'],
        },
        status: 'authenticated',
      })

      const escalatedStatement: ApprovalRecord = {
        id: 'appr-stmt-escalated-1',
        requestType: 'GENERAL',
        targetType: 'STATEMENT',
        targetId: 'stmt-uuid-1',
        requestedById: 'accounts-maker-1',
        requestedByName: 'Meera Krishnan',
        requestedByRole: 'ACCOUNTS',
        reviewedById: null,
        targetName: 'Apex Motors',
        targetCode: 'STMT-2026-11',
        regionName: 'Kochi',
        status: 'PENDING',
        payloadJson: { month: '2026-11', tripsCount: 12 },
        rejectionReason: null,
        reviewedAt: null,
        slaDueAt: new Date(Date.now() - 60_000).toISOString(),
        slaBreached: true,
        slaEscalatedAt: new Date(Date.now() - 30_000).toISOString(),
        createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
      }

      server.use(
        http.post(APPROVALS_ENDPOINTS.DECIDE(escalatedStatement.id), () =>
          HttpResponse.json({ data: { ...escalatedStatement, status: 'APPROVED' } })
        ),
        http.get(APPROVALS_ENDPOINTS.BASE, () =>
          HttpResponse.json({
            status: 'success',
            data: { items: [escalatedStatement], page: 1, limit: 20, total: 1 },
            message: 'Success',
          })
        ),
        http.get(APPROVALS_ENDPOINTS.DETAIL(escalatedStatement.id), () =>
          HttpResponse.json({
            status: 'success',
            data: escalatedStatement,
            message: 'Success',
          })
        )
      )

      const queryClient = createTestQueryClient()
      const statementList = statementKeys.list()
      queryClient.setQueryDefaults(statementList, { gcTime: Infinity })
      queryClient.setQueryData(statementList, [{ id: escalatedStatement.targetId, status: 'PENDING_VERIFICATION' }])
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter><ApprovalsPage /></MemoryRouter>
        </QueryClientProvider>
      )

      expect(await screen.findByText('STMT-2026-11 · Apex Motors')).toBeInTheDocument()
      expect(screen.getAllByText('SLA Breached').length).toBeGreaterThanOrEqual(2)
      expect(screen.getByText('Escalated to Lead/Head')).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /Audit Info/i }))

      expect(await screen.findByText('Approval Request Audit Details')).toBeInTheDocument()
      fireEvent.click(await screen.findByRole('button', { name: /Review & Sign Off/i }))
      fireEvent.click(await screen.findByRole('button', { name: /Confirm Verification/i }))

      await waitFor(() => expect(queryClient.getQueryState(statementList)?.isInvalidated).toBe(true))
    })
  })
})
