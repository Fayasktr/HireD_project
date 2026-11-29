import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TripDetailDrawer } from '../Components/TripDetailDrawer'
import { TripDetailPage } from '../Pages/TripDetailPage'
import { TripsTable } from '../Components/TripsTable'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { resetTestDatabase, setActiveTestAdmin } from '@/Test/Handlers'
import type { Trip } from '../Types'

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  })
}

const SAMPLE_TRIP: Trip = {
  id: 'trip-101',
  tripCode: 'TRP-1001',
  orderCode: 'ORD-9021',
  clientName: 'Malabar Seafood Exporters',
  contactPersonName: 'Faizal Rahman',
  contactPersonPhone: '+919847112233',
  pickupAddress: 'Willingdon Island Wharf 4, Kochi Port',
  pickupLatitude: 9.9658,
  pickupLongitude: 76.2731,
  dropAddress: 'Cochin International Airport Cargo Terminal',
  dropLatitude: 10.1518,
  dropLongitude: 76.4019,
  scheduledDatetime: '2026-11-29T09:30:00.000Z',
  vehicleType: 'SUV/MUV',
  tripAmount: 2450,
  driverSplitPercent: 70,
  driverShareAmount: 1715,
  companyShareAmount: 735,
  status: 'ASSIGNED',
  otpCode: '492817',
  driverId: 'drv-101',
  driverName: 'Sunil Kulkarni',
  driverPhone: '+919842308819',
  entityType: 'B2B',
  category: 'DELIVERY',
  pickupRegionId: '11111111-1111-4111-8111-111111111111',
  isAmountEditable: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

describe('Trip Editing & Activity Log Recording (FR-1101, FR-1102, FR-1107)', () => {
  beforeEach(() => {
    resetTestDatabase()
    useAuthStore.setState({
      accessToken: 'test-token',
      status: 'authenticated',
      admin: {
        id: 'adm-1',
        email: 'admin@hired.test',
        name: 'Asha Admin',
        role: 'ADMIN',
        isSuperAdmin: false,
        canViewPrices: true,
        regions: ['NCR', 'Mumbai'],
      },
    })
  })

  it('requires mandatory edit reason, updates contact/address pre-start, and records log in Activity Log tab', async () => {
    const user = userEvent.setup()
    const queryClient = createTestQueryClient()
    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <TripDetailDrawer trip={SAMPLE_TRIP} isOpen={true} onClose={() => {}} onAssignDriver={() => {}} />
        </QueryClientProvider>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: /Edit Pre-Start/i }))

    const saveBtn = screen.getByRole('button', { name: /Save & Broadcast Changes/i })
    await user.click(saveBtn)
    expect(await screen.findByText(/Mandatory edit reason is required/i)).toBeInTheDocument()

    const contactInput = screen.getByLabelText(/Contact Name/i)
    await user.clear(contactInput)
    await user.type(contactInput, 'Kiran Menon')

    const reasonInput = screen.getByLabelText(/Edit Reason/i)
    await user.type(reasonInput, 'Client changed SPOC before pickup')

    await user.click(saveBtn)

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Edit Trip Details \(Pre-Start\)/i })).not.toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /Activity Log/i }))
    expect(await screen.findByText(/Client changed SPOC before pickup/i)).toBeInTheDocument()
    expect(screen.getByText(/contactName:/i)).toBeInTheDocument()
  })

  it('shows quick Edit button on TripsTable for ASSIGNED and STARTED trips and hides it for CLOSED or HR role', async () => {
    const user = userEvent.setup()
    const onEdit = vi.fn()
    const startedTrip: Trip = { ...SAMPLE_TRIP, id: 'trip-102', tripCode: 'TRP-1002', status: 'STARTED' }
    const closedTrip: Trip = { ...SAMPLE_TRIP, id: 'trip-103', tripCode: 'TRP-1003', status: 'CLOSED' }

    const { rerender } = render(
      <TripsTable
        trips={[SAMPLE_TRIP, startedTrip, closedTrip]}
        onSelectTrip={() => {}}
        onAssignDriver={() => {}}
        onEditTrip={onEdit}
      />,
    )

    const editBtn = screen.getByRole('button', { name: /Edit trip TRP-1001/i })
    expect(editBtn).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Edit trip TRP-1002/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit trip TRP-1003/i })).not.toBeInTheDocument()

    await user.click(editBtn)
    expect(onEdit).toHaveBeenCalledWith(SAMPLE_TRIP)

    useAuthStore.setState({
      admin: {
        id: 'hr-1',
        email: 'hr@hired.test',
        name: 'HR Staff',
        role: 'HR',
        isSuperAdmin: false,
        canViewPrices: false,
        regions: ['NCR'],
      },
    })
    rerender(
      <TripsTable
        trips={[SAMPLE_TRIP]}
        onSelectTrip={() => {}}
        onAssignDriver={() => {}}
        onEditTrip={onEdit}
      />,
    )
    expect(screen.queryByRole('button', { name: /Edit trip TRP-1001/i })).not.toBeInTheDocument()
  })

  it('allows ACCOUNTS to edit tripAmount with mandatory reason and logs change, while hiding for OPERATIONS_EXECUTIVE', async () => {
    const user = userEvent.setup()
    const queryClient = createTestQueryClient()

    setActiveTestAdmin({
      id: 'acc-1',
      email: 'accounts@hired.test',
      name: 'Meera Accounts',
      fullName: 'Meera Accounts',
      role: 'ACCOUNTS',
      isActive: true,
      isSuperAdmin: false,
      createdAt: new Date().toISOString(),
    })
    useAuthStore.setState({
      admin: {
        id: 'acc-1',
        email: 'accounts@hired.test',
        name: 'Meera Accounts',
        role: 'ACCOUNTS',
        isSuperAdmin: false,
        canViewPrices: true,
        regions: ['NCR'],
      },
    })

    const { rerender } = render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <TripDetailDrawer trip={SAMPLE_TRIP} isOpen={true} onClose={() => {}} onAssignDriver={() => {}} />
        </QueryClientProvider>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: /Edit Amount/i }))
    expect(await screen.findByRole('heading', { name: /Edit Trip Amount — TRP-1001/i })).toBeInTheDocument()

    const amountInput = screen.getByLabelText(/New Client Trip Amount/i)
    await user.clear(amountInput)
    await user.type(amountInput, '3100')

    const reasonInput = screen.getByLabelText(/Mandatory Audit Reason/i)
    await user.type(reasonInput, 'Added approved toll and waiting charge')

    await user.click(screen.getByRole('button', { name: /Save Trip Amount/i }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Edit Trip Amount/i })).not.toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /Activity Log/i }))
    expect(await screen.findByText(/Added approved toll and waiting charge/i)).toBeInTheDocument()
    expect(screen.getByText(/Trip amount updated from ₹2450 to ₹3100/i)).toBeInTheDocument()

    useAuthStore.setState({
      admin: {
        id: 'ops-1',
        email: 'ops@hired.test',
        name: 'Ops Exec',
        role: 'OPERATIONS_EXECUTIVE',
        isSuperAdmin: false,
        canViewPrices: false,
        regions: ['NCR'],
      },
    })
    rerender(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <TripDetailDrawer trip={SAMPLE_TRIP} isOpen={true} onClose={() => {}} onAssignDriver={() => {}} />
        </QueryClientProvider>
      </MemoryRouter>,
    )
    expect(screen.queryByRole('button', { name: /Edit Amount/i })).not.toBeInTheDocument()
  })

  it('disables Edit Amount button when trip is locked in a submitted statement', () => {
    const queryClient = createTestQueryClient()
    const lockedTrip: Trip = {
      ...SAMPLE_TRIP,
      isAmountEditable: false,
      amountEditLockReason: 'Included in published statement STM-2026-11',
    }

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <TripDetailDrawer trip={lockedTrip} isOpen={true} onClose={() => {}} onAssignDriver={() => {}} />
        </QueryClientProvider>
      </MemoryRouter>,
    )

    const editAmountBtn = screen.getByRole('button', { name: /Edit Amount/i })
    expect(editAmountBtn).toBeDisabled()
  })

  it('allows editing an active STARTED trip with driver message and logs it in Activity Log', async () => {
    const user = userEvent.setup()
    const queryClient = createTestQueryClient()
    const activeTrip: Trip = { ...SAMPLE_TRIP, id: 'trip-102', tripCode: 'TRP-1002', status: 'STARTED' }

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <TripDetailDrawer trip={activeTrip} isOpen={true} onClose={() => {}} onAssignDriver={() => {}} />
        </QueryClientProvider>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: /Edit Active Trip/i }))
    expect(await screen.findByRole('heading', { name: /Edit Active Trip Details — TRP-1002/i })).toBeInTheDocument()

    const driverMsgInput = screen.getByLabelText(/Driver Audit \/ Message/i)
    await user.type(driverMsgInput, 'Deliver to Gate 3 instead of Gate 1')

    const reasonInput = screen.getByLabelText(/Edit Reason/i)
    await user.type(reasonInput, 'Client requested gate change mid-trip')

    await user.click(screen.getByRole('button', { name: /Save & Broadcast Changes/i }))

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /Edit Active Trip Details/i })).not.toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /Activity Log/i }))
    expect(await screen.findByText(/Client requested gate change mid-trip/i)).toBeInTheDocument()
  })

  it('renders dedicated TripDetailPage at /trips/:id and allows editing active trip', async () => {
    const user = userEvent.setup()
    const queryClient = createTestQueryClient()

    render(
      <MemoryRouter initialEntries={['/trips/trip-102']}>
        <QueryClientProvider client={queryClient}>
          <Routes>
            <Route path="/trips/:id" element={<TripDetailPage />} />
          </Routes>
        </QueryClientProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('button', { name: /Back to Trips/i })).toBeInTheDocument()
    const editBtn = await screen.findByRole('button', { name: /Edit (Active Trip|Pre-Start)/i })
    expect(editBtn).toBeInTheDocument()
    await user.click(editBtn)
    expect(await screen.findByRole('heading', { name: /Edit (Active Trip Details|Trip Details \(Pre-Start\))/i })).toBeInTheDocument()
  })
})
