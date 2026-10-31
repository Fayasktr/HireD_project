import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DriverDetailDrawer } from '../DriverDetailDrawer'
import type { Driver } from '../../Types'

describe('DriverDetailDrawer Profile Tab', () => {
  let queryClient: QueryClient

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    })
  })

  const mockDriver: Driver = {
    id: 'drv-test-2',
    driverCode: 'DRV-2002',
    fullName: 'Ananya Sharma',
    phone: '+919876543211',
    email: 'ananya@example.com',
    status: 'ACTIVE',
    rating: 4.8,
    totalTrips: 142,
    walletBalance: 12500,
    vehicleType: 'Sedan',
    vehicleNumber: 'KA-05-MJ-9999',
    vehicleModel: 'Hyundai Verna',
    profileImageUrl: null,
    bankAccountNumber: '91984601234502',
    bankAccountName: 'Ananya Sharma',
    bankIfscCode: 'HDFC0001234',
    isBankVerified: true,
    unavailableDates: [],
    createdAt: '2026-03-01T10:00:00.000Z',
    updatedAt: '2026-03-01T10:00:00.000Z',
    documents: [],
  }

  it('renders tab named "Profile" and does not have "Profile & Vehicle"', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <DriverDetailDrawer
          driver={mockDriver}
          isOpen={true}
          onClose={vi.fn()}
        />
      </QueryClientProvider>
    )

    expect(screen.getByRole('button', { name: 'Profile' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Profile & Vehicle/i })).not.toBeInTheDocument()
  })

  it('displays Total Trips and Wallet Balance stat tiles without Rating', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <DriverDetailDrawer
          driver={mockDriver}
          isOpen={true}
          onClose={vi.fn()}
        />
      </QueryClientProvider>
    )

    // Stat tiles: Total Trips and Wallet Balance must be present
    expect(screen.getByText('Total Trips')).toBeInTheDocument()
    expect(screen.getByText('142')).toBeInTheDocument()
    expect(screen.getByText('Wallet Balance')).toBeInTheDocument()
    expect(screen.getByText(/₹12,500/)).toBeInTheDocument()

    // Rating must NOT be present
    expect(screen.queryByText('Rating')).not.toBeInTheDocument()
    expect(screen.queryByText('4.8')).not.toBeInTheDocument()
  })

  it('does NOT render Assigned Fleet Vehicle section or vehicle specifications', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <DriverDetailDrawer
          driver={mockDriver}
          isOpen={true}
          onClose={vi.fn()}
        />
      </QueryClientProvider>
    )

    expect(screen.queryByText(/Assigned Fleet Vehicle/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Vehicle Type:/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Vehicle Registration:/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Model Specification:/i)).not.toBeInTheDocument()
    expect(screen.queryByText('KA-05-MJ-9999')).not.toBeInTheDocument()
  })

  it('preserves Direct Settlement Details section on Profile tab', () => {
    render(
      <QueryClientProvider client={queryClient}>
        <DriverDetailDrawer
          driver={mockDriver}
          isOpen={true}
          onClose={vi.fn()}
        />
      </QueryClientProvider>
    )

    expect(screen.getByText(/Direct Settlement Details/i)).toBeInTheDocument()
    expect(screen.getByText(/Bank Account Name:/i)).toBeInTheDocument()
    expect(screen.getByText(/Document status:/i)).toBeInTheDocument()
  })

  it('displays declared unavailable dates and assigned trips on Availability & Shifts tab', async () => {
    const driverWithAvailability: Driver = {
      ...mockDriver,
      unavailableDates: ['2026-11-01', '2026-11-02'],
      tripAssignedDates: ['2026-11-10'],
    }

    render(
      <QueryClientProvider client={queryClient}>
        <DriverDetailDrawer
          driver={driverWithAvailability}
          isOpen={true}
          onClose={vi.fn()}
        />
      </QueryClientProvider>
    )

    const calendarTab = screen.getByRole('button', { name: /Availability & Shifts/i })
    expect(calendarTab).toBeInTheDocument()
    fireEvent.click(calendarTab)

    expect(await screen.findByText('2026-11-01')).toBeInTheDocument()
    expect(screen.getByText('2026-11-02')).toBeInTheDocument()
    expect(screen.getByText('2026-11-10')).toBeInTheDocument()
    expect(screen.queryByText(/No off-duty dates declared/i)).not.toBeInTheDocument()
  })
})
