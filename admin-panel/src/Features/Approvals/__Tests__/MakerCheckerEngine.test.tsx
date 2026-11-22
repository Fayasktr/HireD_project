import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { ApprovalBadge } from '../Components/ApprovalBadge'
import { TwoPersonSignOffModal } from '../Components/TwoPersonSignOffModal'
import { PendingApprovalsQueue } from '../Components/PendingApprovalsQueue'
import type { ApprovalItem } from '../Types'

describe('Maker-Checker Engine & Dual-Control Workflows (PRD FR-103, FR-1106, FR-1202)', () => {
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

  beforeEach(() => {
    useAuthStore.setState({
      admin: null,
      accessToken: null,
      status: 'unauthenticated',
    })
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
      // Logged in as the maker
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

      // Alert must be visible explaining the separation of duty violation
      expect(screen.getByText(/Dual-Admin Separation of Duty Violation/i)).toBeInTheDocument()

      // The approval button must be disabled
      const approveButton = screen.getByRole('button', { name: /Confirm Verification/i })
      expect(approveButton).toBeDisabled()

      // Should not invoke onSignOff if clicked
      fireEvent.click(approveButton)
      expect(onSignOff).not.toHaveBeenCalled()
    })

    it('PERMITS approval if current logged-in user is an independent Checker', async () => {
      // Logged in as a distinct second administrator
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

      // Invariant alert should NOT be present
      expect(screen.queryByText(/Dual-Admin Separation of Duty Violation/i)).not.toBeInTheDocument()

      // The approval button should be enabled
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

      // Switch to Reject action
      fireEvent.click(screen.getByText(/Reject \/ Return/i))

      // Try to submit without notes
      const rejectButton = screen.getByRole('button', { name: /Confirm Rejection/i })
      fireEvent.click(rejectButton)

      // Mandatory validation error shown
      expect(
        screen.getByText(/A mandatory rejection reason is required for audit logs/i)
      ).toBeInTheDocument()
      expect(onSignOff).not.toHaveBeenCalled()
    })
  })

  describe('PendingApprovalsQueue', () => {
    it('renders queue items and allows opening sign-off modal', () => {
      useAuthStore.setState({
        admin: {
          id: 'admin-head-1',
          name: 'Lead Head',
          email: 'lead@hired.com',
          role: 'LEAD_HEAD',
          isSuperAdmin: false,
        },
        status: 'authenticated',
      })

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      })

      render(
        <QueryClientProvider client={queryClient}>
          <PendingApprovalsQueue isOpen={true} onClose={vi.fn()} />
        </QueryClientProvider>
      )

      expect(screen.getByText('Pending Approvals Queue')).toBeInTheDocument()
      expect(screen.getByText('Monthly B2B Statement Sign-Off')).toBeInTheDocument()
    })
  })
})
