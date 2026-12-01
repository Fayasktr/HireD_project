import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { AssignDriverModal } from '../Components/AssignDriverModal'
import { OutsourcedShareCard } from '../Components/OutsourcedShareCard'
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

function Location() {
  const { pathname } = useLocation()
  return <output aria-label="Current route">{pathname}</output>
}

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return render(
    <MemoryRouter>
      <Location />
      <QueryClientProvider client={queryClient}>
        {ui}
      </QueryClientProvider>
    </MemoryRouter>
  )
}

describe('Outsourced Driver Per-Trip Share Configuration (FR-511 to FR-515)', () => {
  const pickupRegionId = '10000000-0000-4000-8000-000000000001'
  const mockTrip: Trip = {
    id: 'trip-101',
    tripCode: 'TRP-101',
    clientName: 'TechCorp Logistics',
    contactPersonName: 'Vikram Mehta',
    contactPersonPhone: '+919876543210',
    pickupAddress: 'Sector 62, Noida',
    pickupRegionId,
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
      http.get(DRIVER_ENDPOINTS.ROSTER, ({ request }) => {
        expect(new URL(request.url).searchParams.get('regions')).toBe(pickupRegionId)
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
      http.post(TRIP_ENDPOINTS.ASSIGN('trip-101'), () => new HttpResponse(null, { status: 404 })),
      http.post(TRIP_ENDPOINTS.REASSIGN('trip-101'), async ({ request }) => {
        expect(await request.json()).toEqual({
          newDriverId: 'drv-out-1',
          reason: 'Operational driver assignment via dispatch desk',
        })
        return HttpResponse.json({ data: { tripId: 'trip-101', status: 'ASSIGNED' } })
      }),
      http.patch(TRIP_ENDPOINTS.OUTSOURCED_SHARE('trip-101'), async ({ request }) => {
        expect(await request.json()).toEqual({
          outsourcedAmount: 950,
          notes: 'Negotiated extra stop allowance',
        })
        return HttpResponse.json({ data: { reviewStage: 'LEAD_HEAD_SIGN_OFF' } })
      }),
    )
  })

  it('opens trip details after assignment without sending a share field', async () => {
    const user = userEvent.setup()
    renderWithClient(<AssignDriverModal trip={mockTrip} isOpen onClose={vi.fn()} />)

    await screen.findByText(/DRV-999 - Ramesh Outsourced/i)
    await user.selectOptions(screen.getByRole('combobox'), 'drv-out-1')
    expect(screen.queryByLabelText(/Agreed share/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Confirm Assignment/i }))
    await waitFor(() => expect(screen.getByLabelText('Current route')).toHaveTextContent('/trips/trip-101'))
  })

  it('submits share and notes to the approval endpoint and renders its result below ₹1,000', async () => {
    const user = userEvent.setup()
    renderWithClient(<OutsourcedShareCard trip={{
      ...mockTrip, status: 'ASSIGNED', driverType: 'OUTSOURCED', outsourcedAmount: 800, outsourcedShareStatus: 'AGREED',
    }} />)

    await user.click(screen.getByRole('button', { name: /Edit agreed share/i }))
    fireEvent.change(screen.getByLabelText(/Agreed share/), { target: { value: '950' } })
    fireEvent.change(screen.getByLabelText(/Adjustment reason/), { target: { value: 'Negotiated extra stop allowance' } })
    await user.click(screen.getByRole('button', { name: /Save share/i }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Awaiting Lead/Head sign-off'))
  })

  it('shows the current review stage without offering Lead/Head direct edits', () => {
    const admin = useAuthStore.getState().admin!
    useAuthStore.setState({ admin: { ...admin, role: 'LEAD_HEAD' } })
    renderWithClient(<OutsourcedShareCard trip={{
      ...mockTrip, status: 'ASSIGNED', driverType: 'OUTSOURCED', outsourcedShareStatus: 'LEAD_HEAD_SIGN_OFF',
    }} />)

    expect(screen.getByText('Awaiting Lead/Head sign-off')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /agreed share/i })).not.toBeInTheDocument()
  })
})
