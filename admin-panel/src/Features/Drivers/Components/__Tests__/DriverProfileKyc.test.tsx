import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DriverProfile } from '../DriverProfile'
import type { Driver } from '../../Types'

describe('DriverProfile KYC Documents Tab Redesign', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    useAuthStore.setState({
      admin: { id: 'admin-profile-test', email: 'admin@example.test', name: 'Test Admin', role: 'ADMIN', isSuperAdmin: false },
    })
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    })
  })

  afterEach(() => useAuthStore.setState({ admin: null }))

  const mockDriver: Driver = {
    id: 'drv-test-1',
    driverCode: 'DRV-1001',
    fullName: 'Rahul Menon',
    phone: '+919876543210',
    email: 'rahul.menon@example.com',
    status: 'ACTIVE',
    zone: 'Bengaluru',
    pincode: '560001',
    locality: 'Indiranagar',
    vehicleType: 'Car',
    vehicleNumber: 'KA-01-AB-1234',
    vehicleModel: 'Maruti Dzire',
    profileImageUrl: null,
    bankAccountNumber: '91984601234502',
    bankAccountName: 'Rahul Menon',
    bankIfscCode: 'SBIN0070142',
    isBankVerified: true,
    unavailableDates: [],
    createdAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-03-01T10:00:00.000Z',
    documents: [
      {
        id: 'doc-pan',
        documentType: 'PAN',
        side: 'SINGLE',
        status: 'APPROVED',
        originalFileName: 'pan_card_secret_name.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 154000,
        submittedAt: '2026-03-01T10:00:00.000Z',
        reviewedAt: '2026-03-01T12:00:00.000Z',
        rejectionReason: null,
        viewUrl: 'https://storage.example.com/pan.jpg',
      },
      {
        id: 'doc-dl',
        documentType: 'DRIVING_LICENCE',
        side: 'FRONT',
        status: 'REJECTED',
        originalFileName: 'license_front_long_file_name.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 210000,
        submittedAt: '2026-03-01T10:00:00.000Z',
        reviewedAt: '2026-03-01T12:00:00.000Z',
        rejectionReason: 'Blurry text',
        viewUrl: 'https://storage.example.com/dl.jpg',
      },
      {
        id: 'doc-passbook',
        documentType: 'PASSBOOK',
        side: 'SINGLE',
        status: 'APPROVED',
        originalFileName: 'passbook_scan.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 320000,
        submittedAt: '2026-03-01T10:00:00.000Z',
        reviewedAt: '2026-03-01T12:00:00.000Z',
        rejectionReason: null,
        viewUrl: 'https://storage.example.com/passbook.jpg',
      },
    ],
  }

  it('renders standard KYC cards with ONLY title, status badge, and View Details button (no file name, size, or date)', async () => {
    const user = userEvent.setup()

    render(
      <QueryClientProvider client={queryClient}>
        <DriverProfile
          driver={mockDriver}
        />
      </QueryClientProvider>
    )

    // Switch to KYC tab
    const kycTab = screen.getByRole('button', { name: /KYC Documents/i })
    await user.click(kycTab)

    // 1. Check PAN card (scoped to avoid collision with header counter or other badges)
    const panTitle = screen.getByText(/PAN \(SINGLE\)/i)
    const panCard = panTitle.closest('div.p-3\\.5, div.p-4') as HTMLElement
    expect(within(panCard).getByText('Verified')).toBeInTheDocument()

    // 2. Check Driving Licence card
    const dlTitle = screen.getByText(/DRIVING LICENCE \(FRONT\)/i)
    const dlCard = dlTitle.closest('div.p-3\\.5, div.p-4') as HTMLElement
    expect(within(dlCard).getByText('Rejected')).toBeInTheDocument()

    // 3. Verify that original file name, size, and date are NOT displayed on standard cards
    expect(screen.queryByText('pan_card_secret_name.jpg')).not.toBeInTheDocument()
    expect(screen.queryByText('license_front_long_file_name.jpg')).not.toBeInTheDocument()
    expect(screen.queryByText(/150 KB/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/205 KB/i)).not.toBeInTheDocument()

    // 4. Verify View Details buttons are present
    const viewButtons = screen.getAllByRole('button', { name: /View Details/i })
    expect(viewButtons.length).toBeGreaterThanOrEqual(3)
  })

  it('renders passbook card displaying bank details WITHOUT an image in the card (images only in modal)', async () => {
    const user = userEvent.setup()

    render(
      <QueryClientProvider client={queryClient}>
        <DriverProfile
          driver={mockDriver}
        />
      </QueryClientProvider>
    )

    // Switch to KYC tab
    const kycTab = screen.getByRole('button', { name: /KYC Documents/i })
    await user.click(kycTab)

    // Bank Passbook title and card container
    const passbookTitle = screen.getByText(/Bank Passbook \(SINGLE\)/i)
    const passbookCard = passbookTitle.closest('div.p-4') as HTMLElement
    expect(passbookCard).toBeInTheDocument()

    // Details scoped to passbook card
    expect(within(passbookCard).getByText('Account Number:')).toBeInTheDocument()
    expect(within(passbookCard).getByText('91984601234502')).toBeInTheDocument()
    expect(within(passbookCard).getByText('Account Holder:')).toBeInTheDocument()
    expect(within(passbookCard).getByText('Rahul Menon')).toBeInTheDocument()
    expect(within(passbookCard).getByText('IFSC Code:')).toBeInTheDocument()
    expect(within(passbookCard).getByText('SBIN0070142')).toBeInTheDocument()

    // Passbook card MUST NOT render an image preview
    expect(within(passbookCard).queryByRole('img')).not.toBeInTheDocument()

    // Images are only rendered in View Details modal
    const passbookViewBtn = within(passbookCard).getByRole('button', { name: /View Details/i })
    await user.click(passbookViewBtn)

    const passbookModal = screen.getByRole('dialog', { name: /Bank Passbook \(SINGLE\)/i })
    expect(passbookModal).toBeInTheDocument()
    const modalImg = within(passbookModal).getByRole('img', { name: /Bank Passbook \(SINGLE\)/i })
    expect(modalImg).toBeInTheDocument()
    expect(modalImg).toHaveAttribute('src', 'https://storage.example.com/passbook.jpg')
  })

  it('opens DocumentViewerModal without open original or download buttons when clicking View Details', async () => {
    const user = userEvent.setup()

    render(
      <QueryClientProvider client={queryClient}>
        <DriverProfile
          driver={mockDriver}
        />
      </QueryClientProvider>
    )

    // Switch to KYC tab
    const kycTab = screen.getByRole('button', { name: /KYC Documents/i })
    await user.click(kycTab)

    // Click View Details on PAN
    const viewButtons = screen.getAllByRole('button', { name: /View Details/i })
    await user.click(viewButtons[0])

    // Verify modal is open by its accessible title
    const modal = screen.getByRole('dialog', { name: /PAN \(SINGLE\)/i })
    expect(modal).toBeInTheDocument()

    // No Open Original button
    expect(within(modal).queryByRole('link', { name: /Open Original/i })).not.toBeInTheDocument()

    // No Download button
    expect(within(modal).queryByRole('link', { name: /Download/i })).not.toBeInTheDocument()

    // Has Close button (both modal header X button and bottom Close button)
    const closeButtons = within(modal).getAllByRole('button', { name: /Close/i })
    expect(closeButtons.length).toBeGreaterThanOrEqual(1)
  })

  it('renders Re-uploaded badge for documents with RE_UPLOADED status', async () => {
    const user = userEvent.setup()
    const driverWithReuploaded: Driver = {
      ...mockDriver,
      documents: [
        {
          id: 'doc-aadhaar',
          documentType: 'AADHAAR',
          side: 'FRONT',
          status: 'RE_UPLOADED',
          originalFileName: 'aadhaar_resubmitted.jpg',
          contentType: 'image/jpeg',
          sizeBytes: 154000,
          submittedAt: '2026-03-02T10:00:00.000Z',
          reviewedAt: null,
          rejectionReason: 'Blurry previously',
          viewUrl: 'https://storage.example.com/aadhaar.jpg',
        },
      ],
    }

    render(
      <QueryClientProvider client={queryClient}>
        <DriverProfile
          driver={driverWithReuploaded}
        />
      </QueryClientProvider>
    )

    const kycTab = screen.getByRole('button', { name: /KYC Documents/i })
    await user.click(kycTab)

    const aadhaarTitle = screen.getByText(/AADHAAR \(FRONT\)/i)
    const aadhaarCard = aadhaarTitle.closest('div.p-3\\.5, div.p-4') as HTMLElement
    expect(within(aadhaarCard).getByText('Re-uploaded')).toBeInTheDocument()
  })
})
