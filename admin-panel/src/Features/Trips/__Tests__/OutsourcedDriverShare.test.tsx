import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { AssignDriverModal } from '../Components/AssignDriverModal'
import { TripDetailDrawer } from '../Components/TripDetailDrawer'
import { TRIP_ENDPOINTS } from '../Api/Endpoints'
import { DRIVER_ENDPOINTS } from '@/Features/Drivers/Api/DriverEndpoints'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { toast } from '@/Store/UseToastStore'
import type { Trip } from '../Types'

vi.mock('@/Store/UseToastStore', () => ({
  toast: {
    success: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    edit: vi.fn(),
    error: vi.fn(),
  },
}))

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <MemoryRouter>
      <QueryClientProvider client={queryClient}>
        {ui}
      </QueryClientProvider>
    </MemoryRouter>
  )
}

describe('Outsourced Driver Per-Trip Share Configuration (FR-511 to FR-515)', () => {
  const mockTrip: Trip = {
    id: 'trip-101',
    tripCode: 'TRP-101',
    clientName: 'TechCorp Logistics',
    contactPersonName: 'Vikram Mehta',
    contactPersonPhone: '+919876543210',
    pickupAddress: 'Sector 62, Noida',
    pickupLatitude: 28.62,
    pickupLongitude: 77.36,
    dropAddress: 'Cyber City, Gurugram',
    dropLatitude: 28.49,
    dropLongitude: 77.08,
    scheduledDatetime: '2026-11-25T10:00:00.000Z',
    vehicleType: 'Car',
    tripAmount: 2500,
    driverSplitPercent: 70,
    driverShareAmount: 850,
    companyShareAmount: 1650,
    status: 'UNASSIGNED',
    otpCode: '4321',
    createdAt: '2026-11-24T00:00:00.000Z',
    updatedAt: '2026-11-24T00:00:00.000Z',
  }

  const mockOutsourcedDriver = {
    id: 'drv-out-1',
    driverCode: 'DRV-999',
    fullName: 'Ramesh Outsourced',
    phone: '+919811223344',
    status: 'ACTIVE',
    driverType: 'OUTSOURCED',
    vehicleType: 'Car',
    vehicleNumber: 'DL01AB9999',
    isOnline: true,
  }

  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      admin: {
        id: 'adm-ops-1',
        name: 'Ops Manager',
        email: 'ops@hired.com',
        role: 'ADMIN',
        isSuperAdmin: false,
      },
      status: 'authenticated',
    })

    server.use(
      http.get(DRIVER_ENDPOINTS.ROSTER, () => {
        return HttpResponse.json({
          status: 'success',
          data: {
            items: [mockOutsourcedDriver],
            total: 1,
            page: 1,
            limit: 50,
          },
        })
      }),
      http.post(TRIP_ENDPOINTS.ASSIGN('trip-101'), async ({ request }) => {
        const body = (await request.json()) as {
          driverId: string
          driverName: string
          outsourcedAmount?: number
        }
        const outsourcedAmount = body.outsourcedAmount ?? 0
        return HttpResponse.json({
          success: true,
          data: {
            ...mockTrip,
            status: 'ASSIGNED',
            driverId: body.driverId,
            driverName: body.driverName,
            driverType: 'OUTSOURCED',
            outsourcedAmount: body.outsourcedAmount,
            isHeldForReview: outsourcedAmount > 1000,
          },
        })
      }),
      http.patch(TRIP_ENDPOINTS.TRIP('trip-101'), async ({ request }) => {
        const body = (await request.json()) as {
          outsourcedAmount?: number
          reason?: string
        }
        const outsourcedAmount = body.outsourcedAmount ?? 0
        return HttpResponse.json({
          success: true,
          data: {
            ...mockTrip,
            status: 'ASSIGNED',
            driverId: 'drv-out-1',
            driverName: 'Ramesh Outsourced',
            driverType: 'OUTSOURCED',
            outsourcedAmount: body.outsourcedAmount,
            isHeldForReview: outsourcedAmount > 1000,
          },
        })
      })
    )
  })

  it('displays outsourced share input when selecting an OUTSOURCED driver in AssignDriverModal', async () => {
    const user = userEvent.setup()
    renderWithClient(
      <AssignDriverModal
        trip={mockTrip}
        isOpen={true}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(screen.getByText(/DRV-999 - Ramesh Outsourced/i)).toBeInTheDocument()
    })

    // Select the outsourced driver
    const driverSelect = screen.getByRole('combobox')
    await user.selectOptions(driverSelect, 'drv-out-1')

    // Outsourced configuration card appears
    await waitFor(() => {
      expect(screen.getByText(/Outsourced Driver Agreed Share Configuration/i)).toBeInTheDocument()
    })

    const shareInput = screen.getByLabelText(/Agreed Outsourced Payout Amount/i)
    expect(shareInput).toBeInTheDocument()

    // Test entering amount > 1000 triggers the threshold warning banner
    fireEvent.change(shareInput, { target: { value: '1200' } })

    await waitFor(() => {
      expect(screen.getByText(/Lead\/Head Approval Required:/i)).toBeInTheDocument()
      expect(screen.getByText(/exceeding ₹1,000 is automatically held for review/i)).toBeInTheDocument()
    })

    // Submit assignment
    const assignBtn = screen.getByRole('button', { name: /Confirm Assignment/i })
    await user.click(assignBtn)

    await waitFor(() => {
      expect(toast.info).toHaveBeenCalledWith(
        expect.stringContaining('held for Lead/Head review')
      )
    })
  })

  it('renders outsourced payout card and review hold banner in TripDetailDrawer', async () => {
    const outsourcedTrip: Trip = {
      ...mockTrip,
      status: 'ASSIGNED',
      driverId: 'drv-out-1',
      driverName: 'Ramesh Outsourced',
      driverPhone: '+919811223344',
      driverType: 'OUTSOURCED',
      outsourcedAmount: 1400,
      isHeldForReview: true,
    }

    renderWithClient(
      <TripDetailDrawer
        trip={outsourcedTrip}
        isOpen={true}
        onClose={vi.fn()}
        onAssignDriver={vi.fn()}
      />
    )

    expect(screen.getByText(/Outsourced Payout Model \(FR-511\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Held for Lead\/Head Review \(> ₹1,000\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Under PRD FR-103 \/ FR-511/i)).toBeInTheDocument()
  })

  it('allows authorized staff to edit outsourced share in TripDetailDrawer', async () => {
    const user = userEvent.setup()
    const outsourcedTrip: Trip = {
      ...mockTrip,
      status: 'ASSIGNED',
      driverId: 'drv-out-1',
      driverName: 'Ramesh Outsourced',
      driverPhone: '+919811223344',
      driverType: 'OUTSOURCED',
      outsourcedAmount: 800,
      isHeldForReview: false,
    }

    renderWithClient(
      <TripDetailDrawer
        trip={outsourcedTrip}
        isOpen={true}
        onClose={vi.fn()}
        onAssignDriver={vi.fn()}
      />
    )

    const editBtn = screen.getByRole('button', { name: /Edit Agreed Share/i })
    await user.click(editBtn)

    // Form appears
    expect(screen.getByText(/Adjust Outsourced Share \(FR-515\)/i)).toBeInTheDocument()

    const amountInput = screen.getByLabelText(/New Outsourced Amount/i)
    const reasonInput = screen.getByLabelText(/Mandatory Audit Reason/i)

    fireEvent.change(amountInput, { target: { value: '950' } })
    fireEvent.change(reasonInput, { target: { value: 'Negotiated extra stop allowance' } })

    const saveBtn = screen.getByRole('button', { name: /Save Share/i })
    await user.click(saveBtn)

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(
        expect.stringContaining('Outsourced share updated to ₹950')
      )
    })
  })
})
