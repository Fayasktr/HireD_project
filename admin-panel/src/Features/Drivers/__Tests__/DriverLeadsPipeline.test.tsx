import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DriverLeadsKanban } from '../Components/DriverLeadsKanban'
import { DocumentViewerModal } from '../Components/DocumentViewerModal'
import type { Driver, DriverDocumentItem } from '../Types'

describe('Driver Leads Pipeline (5-Stage Kanban & Document Inspection)', () => {
  const mockDrivers: Driver[] = [
    {
      id: 'lead-1',
      driverCode: 'DRV-101',
      fullName: 'Anoop Nair',
      phone: '9847123456',
      status: 'PENDING_ONBOARDING',
      zone: 'Ernakulam',
      documents: [],
      createdAt: '2026-11-20T10:00:00Z',
      updatedAt: '2026-11-20T10:00:00Z',
    },
    {
      id: 'lead-2',
      driverCode: 'DRV-102',
      fullName: 'Manoj Kumar',
      phone: '9847234567',
      status: 'PENDING_REVIEW',
      zone: 'Kochi',
      documents: [
        {
          id: 'doc-dl',
          documentType: 'DRIVING_LICENCE',
          side: 'FRONT',
          status: 'PENDING_REVIEW',
          submittedAt: '2026-11-21T10:00:00Z',
          reviewedAt: null,
          rejectionReason: null,
          viewUrl: 'https://example.com/dl.jpg',
        },
      ],
      createdAt: '2026-11-21T10:00:00Z',
      updatedAt: '2026-11-21T10:00:00Z',
    },
    {
      id: 'lead-3',
      driverCode: 'DRV-103',
      fullName: 'Rahul Menon',
      phone: '9847345678',
      status: 'PENDING_REVIEW',
      zone: 'Thiruvananthapuram',
      documents: [
        {
          id: 'doc-dl-rej',
          documentType: 'DRIVING_LICENCE',
          side: 'FRONT',
          status: 'REJECTED',
          submittedAt: '2026-11-21T10:00:00Z',
          reviewedAt: '2026-11-21T12:00:00Z',
          rejectionReason: 'Blurry photo',
          viewUrl: 'https://example.com/dl.jpg',
        },
      ],
      createdAt: '2026-11-21T10:00:00Z',
      updatedAt: '2026-11-21T10:00:00Z',
    },
    {
      id: 'lead-4',
      driverCode: 'DRV-104',
      fullName: 'Deepu Thomas',
      phone: '9847456789',
      status: 'PENDING_REVIEW',
      zone: 'Kozhikode',
      documents: [
        { id: '1', documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'APPROVED' },
        { id: '2', documentType: 'AADHAAR', side: 'FRONT', status: 'APPROVED' },
        { id: '3', documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' },
        { id: '4', documentType: 'PCC', side: 'SINGLE', status: 'APPROVED' },
      ],
      createdAt: '2026-11-21T10:00:00Z',
      updatedAt: '2026-11-21T10:00:00Z',
    },
    {
      id: 'lead-5',
      driverCode: 'DRV-105',
      fullName: 'Kiran Joseph',
      phone: '9847567890',
      status: 'ACTIVE',
      zone: 'Ernakulam',
      documents: [
        { id: '1', documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'APPROVED' },
        { id: '2', documentType: 'AADHAAR', side: 'FRONT', status: 'APPROVED' },
        { id: '3', documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' },
        { id: '4', documentType: 'PCC', side: 'SINGLE', status: 'APPROVED' },
      ],
      createdAt: '2026-11-21T10:00:00Z',
      updatedAt: '2026-11-21T10:00:00Z',
    },
  ]

  it('renders all 5 pipeline columns and maps driver leads accurately', () => {
    const handleSelect = vi.fn()
    render(
      <DriverLeadsKanban
        drivers={mockDrivers}
        isLoading={false}
        onSelectDriver={handleSelect}
      />
    )

    // Verify column headers exist
    expect(screen.getByRole('heading', { level: 4, name: 'Submitted' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 4, name: 'Under Review' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 4, name: 'Verified / Corrections' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 4, name: 'Approved' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 4, name: 'Active' })).toBeInTheDocument()

    // Verify drivers are in their respective columns
    expect(screen.getByText('Anoop Nair')).toBeInTheDocument()
    expect(screen.getByText('Manoj Kumar')).toBeInTheDocument()
    expect(screen.getByText('Rahul Menon')).toBeInTheDocument()
    expect(screen.getByText('Deepu Thomas')).toBeInTheDocument()
    expect(screen.getByText('Kiran Joseph')).toBeInTheDocument()

    // Clicking card triggers callback
    fireEvent.click(screen.getByText('Anoop Nair'))
    expect(handleSelect).toHaveBeenCalledWith(mockDrivers[0])
  })

  it('renders verify and reject actions inside DocumentViewerModal and confirms rejection with mandatory reason', async () => {
    const user = userEvent.setup()
    const handleApprove = vi.fn()
    const handleReject = vi.fn()
    const handleClose = vi.fn()

    const mockDoc: DriverDocumentItem = {
      id: 'doc-inspect-1',
      documentType: 'DRIVING_LICENCE',
      side: 'FRONT',
      status: 'PENDING_REVIEW',
      viewUrl: 'https://example.com/dl.jpg',
      submittedAt: '2026-11-20T10:00:00Z',
    }

    render(
      <DocumentViewerModal
        isOpen={true}
        documentItem={mockDoc}
        driverName="Rahul Menon"
        onClose={handleClose}
        onApprove={handleApprove}
        onReject={handleReject}
      />
    )

    // Verify Action buttons are present
    const verifyBtn = screen.getByRole('button', { name: /Verify Document/i })
    const rejectBtn = screen.getByRole('button', { name: /^Reject$/i })
    expect(verifyBtn).toBeInTheDocument()
    expect(rejectBtn).toBeInTheDocument()

    // Click Reject to open the inline rejection panel
    await user.click(rejectBtn)

    expect(screen.getByText(/Specify Document Rejection Reason/i)).toBeInTheDocument()
    const confirmBtn = screen.getByRole('button', { name: /Confirm Rejection/i })
    expect(confirmBtn).toBeDisabled() // Reason must be >= 5 chars

    // Click a quick reason
    const quickReason = screen.getByRole('button', { name: /Blurry or unreadable photo/i })
    await user.click(quickReason)

    expect(confirmBtn).toBeEnabled()
    await user.click(confirmBtn)

    expect(handleReject).toHaveBeenCalledWith(mockDoc, 'Blurry or unreadable photo')
  })
})
