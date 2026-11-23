import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DocumentViewerModal } from '../DocumentViewerModal'
import type { DriverDocumentItem } from '../../Types'

describe('DocumentViewerModal Mobile-Responsive Inspection Suite', () => {
  const mockImageDocument: DriverDocumentItem = {
    id: 'doc-1',
    documentType: 'DRIVING_LICENCE',
    side: 'FRONT',
    status: 'APPROVED',
    originalFileName: 'commercial_license_front_high_res.jpg',
    contentType: 'image/jpeg',
    sizeBytes: 204800, // 200 KB
    submittedAt: '2026-03-01T10:00:00.000Z',
    reviewedAt: '2026-03-01T12:00:00.000Z',
    rejectionReason: null,
    viewUrl: 'https://storage.example.com/drivers/drv-1/dl_front.jpg',
  }

  const mockPdfDocument: DriverDocumentItem = {
    id: 'doc-2',
    documentType: 'PCC',
    side: 'SINGLE',
    status: 'APPROVED',
    originalFileName: 'police_clearance_certificate_official.pdf',
    contentType: 'application/pdf',
    sizeBytes: 512000, // 500 KB
    submittedAt: '2026-03-01T10:00:00.000Z',
    reviewedAt: '2026-03-01T12:00:00.000Z',
    rejectionReason: null,
    viewUrl: 'https://storage.example.com/drivers/drv-1/pcc.pdf',
  }

  const mockUnavailableDocument: DriverDocumentItem = {
    id: 'doc-3',
    documentType: 'PAN',
    side: 'SINGLE',
    status: 'APPROVED',
    originalFileName: 'pan_card.jpg',
    contentType: 'image/jpeg',
    sizeBytes: 154000,
    submittedAt: '2026-03-01T10:00:00.000Z',
    reviewedAt: '2026-03-01T12:00:00.000Z',
    rejectionReason: null,
    viewUrl: null,
  }

  const mockPassbookDocument: DriverDocumentItem = {
    id: 'doc-passbook',
    documentType: 'PASSBOOK',
    side: 'SINGLE',
    status: 'APPROVED',
    originalFileName: 'bank_passbook.jpg',
    contentType: 'image/jpeg',
    sizeBytes: 256000,
    submittedAt: '2026-03-01T10:00:00.000Z',
    reviewedAt: '2026-03-01T12:00:00.000Z',
    rejectionReason: null,
    viewUrl: 'https://storage.example.com/drivers/drv-1/passbook.jpg',
  }

  it('renders nothing when isOpen is false', () => {
    const { container } = render(
      <DocumentViewerModal
        isOpen={false}
        documentItem={mockImageDocument}
        onClose={vi.fn()}
      />
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders nothing when documentItem is null', () => {
    const { container } = render(
      <DocumentViewerModal
        isOpen={true}
        documentItem={null}
        onClose={vi.fn()}
      />
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders image document preview without open original or download buttons', () => {
    render(
      <DocumentViewerModal
        isOpen={true}
        documentItem={mockImageDocument}
        driverName="Rahul Menon"
        onClose={vi.fn()}
      />
    )

    // Verify title and description
    expect(screen.getByRole('heading', { level: 2, name: /DRIVING LICENCE \(FRONT\)/i })).toBeInTheDocument()
    expect(screen.getByText(/Verified document for driver Rahul Menon/i)).toBeInTheDocument()

    // Verify document status and verified badge
    expect(screen.getByText(/Document Status:/i)).toBeInTheDocument()
    expect(screen.getByText('Verified')).toBeInTheDocument()
    expect(screen.getByText('Size: 200 KB')).toBeInTheDocument()

    // Verify image element
    const img = screen.getByRole('img', { name: /DRIVING LICENCE \(FRONT\)/i })
    expect(img).toBeInTheDocument()
    expect(img).toHaveAttribute('src', mockImageDocument.viewUrl!)

    // Open Original and Download buttons MUST NOT be rendered
    expect(screen.queryByRole('link', { name: /Open Original/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Download/i })).not.toBeInTheDocument()
  })

  it('renders bank account details above the image for passbook documents', () => {
    render(
      <DocumentViewerModal
        isOpen={true}
        documentItem={mockPassbookDocument}
        driverName="Rahul Menon"
        bankDetails={{
          accountNumber: '91984601234502',
          accountHolderName: 'Rahul Menon',
          ifscCode: 'SBIN0070142',
          bankName: 'State Bank of India',
        }}
        onClose={vi.fn()}
      />
    )

    // Title should reflect Bank Passbook
    expect(screen.getByRole('heading', { level: 2, name: /Bank Passbook/i })).toBeInTheDocument()

    // Bank details must be displayed above the image
    expect(screen.getByText('91984601234502')).toBeInTheDocument()
    expect(screen.getByText('SBIN0070142')).toBeInTheDocument()
    expect(screen.getByText('State Bank of India')).toBeInTheDocument()

    // Image is also rendered
    const img = screen.getByRole('img', { name: /Bank Passbook/i })
    expect(img).toBeInTheDocument()
    expect(img).toHaveAttribute('src', mockPassbookDocument.viewUrl!)

    // No open original or download
    expect(screen.queryByRole('link', { name: /Open Original/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Download/i })).not.toBeInTheDocument()
  })

  it('renders PDF preview card when document is a PDF without open original or download buttons', () => {
    render(
      <DocumentViewerModal
        isOpen={true}
        documentItem={mockPdfDocument}
        driverName="Rahul Menon"
        onClose={vi.fn()}
      />
    )

    expect(screen.getByRole('heading', { level: 2, name: /PCC \(SINGLE\)/i })).toBeInTheDocument()
    expect(screen.getByText(/Portable Document Format \(PDF\) • Ready for inspection/i)).toBeInTheDocument()

    // Verify Open PDF button
    const openPdfLink = screen.getByRole('link', { name: /Open PDF in Full Screen Viewer/i })
    expect(openPdfLink).toHaveAttribute('href', mockPdfDocument.viewUrl!)

    // No open original or download
    expect(screen.queryByRole('link', { name: /Open Original/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Download/i })).not.toBeInTheDocument()
  })

  it('renders clean fallback state when viewUrl is null/unavailable', () => {
    render(
      <DocumentViewerModal
        isOpen={true}
        documentItem={mockUnavailableDocument}
        driverName="Rahul Menon"
        onClose={vi.fn()}
      />
    )

    expect(screen.getByText(/Document preview is not currently available/i)).toBeInTheDocument()
    expect(screen.getByText(/The file has not been uploaded yet or is currently being processed/i)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Open Original/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Download/i })).not.toBeInTheDocument()
  })

  it('does not display image urls even if originalFileName contains an image url', () => {
    const docWithUrlAsName: DriverDocumentItem = {
      ...mockImageDocument,
      originalFileName: 'https://storage.googleapis.com/hired-kyc/drivers/drv-123/license_photo.jpg',
    }

    render(
      <DocumentViewerModal
        isOpen={true}
        documentItem={docWithUrlAsName}
        driverName="Rahul Menon"
        onClose={vi.fn()}
      />
    )

    // Ensure raw URL is NOT rendered anywhere in the modal text or element titles
    expect(screen.queryByText(/https:\/\/storage\.googleapis\.com/i)).not.toBeInTheDocument()
    expect(screen.queryByTitle(/https:\/\/storage\.googleapis\.com/i)).not.toBeInTheDocument()
    // Displays clean document title instead
    expect(screen.getAllByText(/DRIVING LICENCE \(FRONT\)/i).length).toBeGreaterThan(0)
  })

  it('triggers onClose callback when Close button is clicked', async () => {
    const handleClose = vi.fn()
    const user = userEvent.setup()

    render(
      <DocumentViewerModal
        isOpen={true}
        documentItem={mockImageDocument}
        onClose={handleClose}
      />
    )

    const closeBtn = screen.getByRole('button', { name: /^Close$/i })
    await user.click(closeBtn)

    expect(handleClose).toHaveBeenCalledTimes(1)
  })

  it('renders RE_UPLOADED status badge and previous rejection reason banner', () => {
    const mockReuploadedDoc: DriverDocumentItem = {
      id: 'doc-reuploaded',
      documentType: 'AADHAAR',
      side: 'FRONT',
      status: 'RE_UPLOADED',
      originalFileName: 'aadhaar_front_resubmitted.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 180000,
      submittedAt: '2026-03-02T10:00:00.000Z',
      reviewedAt: null,
      rejectionReason: 'Previous photo was blurry and unreadable',
      viewUrl: 'https://storage.example.com/drivers/drv-1/aadhaar_new.jpg',
    }

    render(
      <DocumentViewerModal
        isOpen={true}
        documentItem={mockReuploadedDoc}
        driverName="Amit Kumar"
        onClose={vi.fn()}
      />
    )

    // Should display Re-uploaded badge
    expect(screen.getByText('Re-uploaded')).toBeInTheDocument()

    // Should display the previous rejection reason in header
    expect(screen.getByText(/Previous Reason: Previous photo was blurry and unreadable/i)).toBeInTheDocument()

    // Should display the informative re-upload banner
    expect(screen.getByText('Document Re-uploaded by Driver')).toBeInTheDocument()
    expect(screen.getByText(/Please verify that the replacement file addresses the issue above/i)).toBeInTheDocument()
  })
})
