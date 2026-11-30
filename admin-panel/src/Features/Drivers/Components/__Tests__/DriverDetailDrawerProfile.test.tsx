import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { DriverDetailDrawer } from '../DriverDetailDrawer'
import { driverApi } from '../../Api/DriverApi'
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

  afterEach(() => useAuthStore.setState({ admin: null }))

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

  it('calls PATCH /drivers/:id/profile without regionId or assignedRegions when Save Profile Settings is clicked', async () => {
    useAuthStore.setState({
      admin: { id: 'admin-profile-test', email: 'admin@example.test', name: 'Test Admin', role: 'ADMIN', isSuperAdmin: false },
    })
    const onSuccess = vi.fn()
    const updateSpy = vi.spyOn(driverApi, 'updateDriverProfile')

    render(
      <QueryClientProvider client={queryClient}>
        <DriverDetailDrawer
          driver={mockDriver}
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={onSuccess}
        />
      </QueryClientProvider>
    )

    // Switch to Salaried
    const salariedBtn = screen.getByRole('button', { name: /Salaried \+ %/i })
    fireEvent.click(salariedBtn)

    // Enter monthly base salary
    const salaryInput = screen.getByPlaceholderText('e.g. 25000')
    fireEvent.change(salaryInput, { target: { value: '35000' } })

    // Click Save Profile Settings
    const saveBtn = screen.getByRole('button', { name: /Save Profile Settings/i })
    fireEvent.click(saveBtn)

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalled()
      expect(updateSpy).toHaveBeenCalledWith('drv-test-2', {
        driverType: 'SALARIED',
        monthlySalary: 35000,
        salaryPayoutPercent: 25,
      })
    })

    // Confirm that payload strictly does NOT contain assignedRegions or regionId
    const calledPayload = updateSpy.mock.calls[0][1] as Record<string, unknown>
    expect(calledPayload).not.toHaveProperty('assignedRegions')
    expect(calledPayload).not.toHaveProperty('regionId')
  })

  it('displays operating regions as read-only driver preference and blocks admin/staff from assigning or editing', () => {
    const driverWithRegions: Driver = {
      ...mockDriver,
      assignedRegions: ['Kochi Central', 'Ernakulam South'],
    }

    render(
      <QueryClientProvider client={queryClient}>
        <DriverDetailDrawer
          driver={driverWithRegions}
          isOpen={true}
          onClose={vi.fn()}
        />
      </QueryClientProvider>
    )

    // Operating Regions (Driver Preference) label should be visible
    expect(screen.getByText(/Operating Regions \(Driver Preference\):/i)).toBeInTheDocument()
    expect(screen.getByText(/2 region\(s\) selected/i)).toBeInTheDocument()

    // Badges for driver's chosen regions are visible (present in summary card and read-only preference list)
    expect(screen.getAllByText('Kochi Central').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Ernakulam South').length).toBeGreaterThanOrEqual(1)

    // Informational note that admin/staff cannot assign or edit regions
    expect(
      screen.getByText(
        /Operating regions are chosen directly by the driver according to their preference and cannot be assigned or edited by admin or staff\./i
      )
    ).toBeInTheDocument()

    // Confirm regions are NOT interactive buttons (admin/staff cannot click to toggle/assign)
    expect(screen.queryByRole('button', { name: 'Kochi Central' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ernakulam South' })).not.toBeInTheDocument()
  })

  it('displays empty state when driver has not selected any operating regions', () => {
    const driverWithoutRegions: Driver = {
      ...mockDriver,
      assignedRegions: [],
      regionId: null,
      zone: null,
      preferredZone: null,
    }

    render(
      <QueryClientProvider client={queryClient}>
        <DriverDetailDrawer
          driver={driverWithoutRegions}
          isOpen={true}
          onClose={vi.fn()}
        />
      </QueryClientProvider>
    )

    expect(screen.getByText(/No operating regions selected by driver\./i)).toBeInTheDocument()
    expect(screen.getByText(/0 region\(s\) selected/i)).toBeInTheDocument()
  })
})
