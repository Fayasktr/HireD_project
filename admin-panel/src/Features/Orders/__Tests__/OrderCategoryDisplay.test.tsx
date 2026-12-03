import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '@/Test/Setup'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { orderApi } from '@/Features/Orders/Api/OrderApi'
import { OrderCard } from '@/Features/Orders/Components/OrderCard'
import { OrderDetailDrawer } from '@/Features/Orders/Components/OrderDetailDrawer'
import { AcceptOrderModal } from '@/Features/Orders/Components/AcceptOrderModal'
import { DispatchDriverModal } from '@/Features/Orders/Components/DispatchDriverModal'
import type { Order } from '@/Features/Orders/Types'

function renderWithQuery(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

const baseOrderProps: Order = {
  id: 'ord-cat-1',
  orderCode: 'ORD-20261202-CAT1',
  companyId: 'cmp-1',
  companyName: 'Kochi Fleet Corp',
  status: 'RECEIVED',
  source: 'B2B_PORTAL',
  pickupAddress: 'Edappally Hub, Kochi',
  pickupLatitude: 10.02,
  pickupLongitude: 76.31,
  dropAddress: 'Vyttila Mobility Hub, Kochi',
  dropLatitude: 9.96,
  dropLongitude: 76.31,
  vehicleNeeded: 'SUV_MUV',
  goodsType: 'FLEET',
  cargoWeightKg: 0,
  distanceKm: 12,
  etaMinutes: 25,
  scheduledDate: '2026-12-02',
  scheduledTime: '14:30',
  scheduledAt: '2026-12-02T09:00:00.000Z',
  fare: 1500,
  amount: 1500,
  createdAt: '2026-12-02T04:00:00.000Z',
  updatedAt: '2026-12-02T04:00:00.000Z',
}

describe('Order Category DTO Mapping & Admin UI Display', () => {
  beforeEach(() => {
    useAuthStore.getState().clearSession()
    useAuthStore.getState().setSession({
      accessToken: 'admin-token',
      expiresIn: 900,
      admin: {
        id: 'adm-001',
        email: 'admin@hired.com',
        name: 'Super Admin',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
        canViewPrices: true,
      },
    })
  })

  it('maps dual-vehicle VEHICLE_CHANGE, RETURN, OTHER_WORKS, and B2C DTOs via orderApi', async () => {
    server.use(
      http.get('/api/v1/staff/orders/triage', () =>
        HttpResponse.json({
          status: 'success',
          data: {
            items: [
              {
                id: 'vc-1',
                code: 'ORD-VC-01',
                status: 'ACCEPTED',
                source: 'B2B_PORTAL',
                companyId: 'cmp-1',
                company: {
                  id: 'cmp-1',
                  companyName: 'Malabar Motors',
                  contactPerson: 'Suresh',
                  contactPhone: '+919847000111',
                  contactEmail: 'ops@malabar.in',
                },
                entityType: 'B2B',
                category: 'VEHICLE_CHANGE',
                pickupAddress: 'Showroom',
                pickupLatitude: 10,
                pickupLongitude: 76,
                dropAddress: 'Yard',
                dropLatitude: 10.1,
                dropLongitude: 76.1,
                scheduledAt: '2026-12-02T09:00:00.000Z',
                reportingAt: '2026-12-02T08:45:00.000Z',
                vehicleNeeded: 'SUV_MUV',
                vehicle: {
                  id: 'v-1',
                  vehicleType: 'SUV_MUV',
                  fuelType: 'DIESEL',
                  transmission: 'AUTOMATIC',
                  vehicleNumber: 'KL-07-VC-1001',
                  makeAndModel: 'Toyota Fortuner',
                },
                secondaryVehicleId: 'v-2',
                secondaryVehicle: {
                  id: 'v-2',
                  vehicleType: 'SEDAN',
                  fuelType: 'ELECTRIC',
                  transmission: 'AUTOMATIC',
                  vehicleNumber: 'KL-07-VC-2002',
                  makeAndModel: 'Hyundai Ioniq 5',
                },
                contactName: 'Suresh',
                contactPhone: '+919847000111',
                contactEmail: 'ops@malabar.in',
                additionalPhones: ['+919847000112'],
                distanceKm: 14,
                etaMinutes: 30,
                amount: 1800,
                createdAt: '2026-12-02T04:00:00.000Z',
                updatedAt: '2026-12-02T04:00:00.000Z',
              },
              {
                id: 'ow-1',
                code: 'ORD-OW-01',
                status: 'RECEIVED',
                source: 'B2B_PORTAL',
                companyId: 'cmp-1',
                company: { companyName: 'Malabar Motors' },
                entityType: 'B2B',
                category: 'OTHER_WORKS',
                workType: 'RTO Passing',
                otpRequired: false,
                customChecklistConfig: [{ id: 'c1', label: 'Emission pass', type: 'BOOLEAN', required: true }],
                pickupAddress: 'Garage',
                dropAddress: 'RTO Kakkanad',
                distanceKm: 6,
                etaMinutes: 20,
                createdAt: '2026-12-02T04:00:00.000Z',
                updatedAt: '2026-12-02T04:00:00.000Z',
              },
            ],
            pagination: { page: 1, limit: 10, total: 2, totalPages: 1 },
          },
        }),
      ),
    )

    const res = await orderApi.getOrders({ page: 1, limit: 10 })
    expect(res.items[0].secondaryVehicle?.vehicleNumber).toBe('KL-07-VC-2002')
    expect(res.items[0].gearType).toBe('AUTOMATIC')
    expect(res.items[0].automatic).toBe(true)
    expect(res.items[0].additionalPhones).toEqual(['+919847000112'])
    expect(res.items[1].workType).toBe('RTO Passing')
    expect(res.items[1].otpRequired).toBe(false)
    expect(res.items[1].customChecklistConfig).toHaveLength(1)
  })

  it('renders both primary and secondary swap vehicles on OrderCard for VEHICLE_CHANGE', () => {
    const vcOrder: Order = {
      ...baseOrderProps,
      category: 'VEHICLE_CHANGE',
      vehicle: {
        id: 'v-1',
        vehicleType: 'SUV_MUV',
        fuelType: 'DIESEL',
        transmission: 'AUTOMATIC',
        vehicleNumber: 'KL-07-VC-1001',
        makeAndModel: 'Toyota Fortuner',
      },
      secondaryVehicle: {
        id: 'v-2',
        vehicleType: 'SEDAN',
        fuelType: 'ELECTRIC',
        transmission: 'AUTOMATIC',
        vehicleNumber: 'KL-07-VC-2002',
        makeAndModel: 'Hyundai Ioniq 5',
      },
    }

    renderWithQuery(
      <OrderCard
        order={vcOrder}
        onSelectOrder={vi.fn()}
        onAcceptOrder={vi.fn()}
        onRejectOrder={vi.fn()}
        onDispatchOrder={vi.fn()}
        onReassignDriver={vi.fn()}
      />,
    )

    expect(screen.getByText('Vehicle Change')).toBeInTheDocument()
    expect(screen.getByText('KL-07-VC-1001')).toBeInTheDocument()
    expect(screen.getByText('Toyota Fortuner')).toBeInTheDocument()
    expect(screen.getByText('Swap Vehicle')).toBeInTheDocument()
    expect(screen.getByText('KL-07-VC-2002')).toBeInTheDocument()
    expect(screen.getByText('Hyundai Ioniq 5')).toBeInTheDocument()
  })

  it('renders category-specific details in OrderDetailDrawer across VEHICLE_CHANGE, OTHER_WORKS, RETURN, and B2C', async () => {
    const mockDetailOrder = (order: Order) => {
      server.use(
        http.get(`/api/v1/staff/orders/${order.id}`, () =>
          HttpResponse.json({
            status: 'success',
            data: { order, suggestedDrivers: [] },
          }),
        ),
      )
    }

    // 1. OTHER_WORKS
    const otherWorksOrder: Order = {
      ...baseOrderProps,
      id: 'ord-ow-drawer',
      category: 'OTHER_WORKS',
      workType: 'Periodic Service',
      otpRequired: false,
      customChecklistConfig: [
        { id: 'c1', label: 'Collect service invoice', type: 'photo', required: true },
        { id: 'c2', label: 'Advisor remarks', type: 'text', required: false },
      ],
    }
    mockDetailOrder(otherWorksOrder)

    const { rerender } = renderWithQuery(
      <OrderDetailDrawer
        order={otherWorksOrder}
        linkedOrderId={null}
        isOpen
        onClose={vi.fn()}
        onAcceptOrder={vi.fn()}
        onRejectOrder={vi.fn()}
        onDispatchOrder={vi.fn()}
        onReassignDriver={vi.fn()}
      />,
    )

    expect(screen.getByText('Other Works Configuration')).toBeInTheDocument()
    expect(screen.getByText('Periodic Service')).toBeInTheDocument()
    expect(screen.getByText('OTP Not Required')).toBeInTheDocument()
    expect(screen.getByText('Collect service invoice')).toBeInTheDocument()
    expect(screen.getByText('Photo')).toBeInTheDocument()
    expect(screen.getByText('Advisor remarks')).toBeInTheDocument()
    expect(screen.getByText('Text')).toBeInTheDocument()

    // 2. RETURN with Yard Receiver OTP & Credit Hold
    const returnOrder: Order = {
      ...baseOrderProps,
      id: 'ord-ret-drawer',
      status: 'HELD_FOR_CREDIT_APPROVAL',
      category: 'RETURN',
      isCreditHeld: true,
      creditHeldReason: 'Partner credit limit exceeded by INR 5,000',
      yardRuleRequired: true,
      reportingAt: '2026-12-02T08:45:00.000Z',
      yardReceiverOtp: '8822',
      contactName: 'Yard Supervisor',
      contactPhone: '+919847000222',
      additionalPhones: ['+919847000223'],
    }
    mockDetailOrder(returnOrder)

    rerender(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <OrderDetailDrawer
          order={returnOrder}
          linkedOrderId={null}
          isOpen
          onClose={vi.fn()}
          onAcceptOrder={vi.fn()}
          onRejectOrder={vi.fn()}
          onDispatchOrder={vi.fn()}
          onReassignDriver={vi.fn()}
        />
      </QueryClientProvider>,
    )

    expect(screen.getByText('Partner credit limit exceeded by INR 5,000')).toBeInTheDocument()
    expect(screen.getByText('Yard Receiver')).toBeInTheDocument()
    expect(screen.getByText('Yard Receiver OTP')).toBeInTheDocument()
    expect(screen.getByText('8822')).toBeInTheDocument()
    expect(screen.getByText('Yard Return Handover Rules')).toBeInTheDocument()

    // 3. B2C
    const b2cOrder: Order = {
      ...baseOrderProps,
      id: 'ord-b2c-drawer',
      entityType: 'B2C',
      category: 'B2C',
      b2cType: 'ROUND_TRIP',
      companyName: '',
      contactName: 'Anjali Menon',
      b2cLinkOtp: '5511',
      categoryDetails: {
        category: 'B2C',
        entityType: 'B2C',
        b2cType: 'ROUND_TRIP',
        otpRequired: true,
        yardRuleRequired: false,
        b2cDetails: {
          b2cType: 'ROUND_TRIP',
          customerName: 'Anjali Menon',
          customerPhone: '+919847123456',
          customerEmail: 'anjali@example.com',
          extraContactPhone: '+919847009988',
          additionalPhones: ['+919847009988'],
          b2cLinkOtp: '5511',
          packageName: '4Hr / 40Km Standard',
        },
      },
    }
    mockDetailOrder(b2cOrder)

    rerender(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <OrderDetailDrawer
          order={b2cOrder}
          linkedOrderId={null}
          isOpen
          onClose={vi.fn()}
          onAcceptOrder={vi.fn()}
          onRejectOrder={vi.fn()}
          onDispatchOrder={vi.fn()}
          onReassignDriver={vi.fn()}
        />
      </QueryClientProvider>,
    )

    expect(screen.getByText('B2C Retail Trip Configuration')).toBeInTheDocument()
    expect(screen.getByText('Round Trip')).toBeInTheDocument()
    expect(screen.getByText('4Hr / 40Km Standard')).toBeInTheDocument()
    expect(screen.getByText('Customer Link OTP')).toBeInTheDocument()
    expect(screen.getByText('5511')).toBeInTheDocument()

    // 4. VEHICLE_CHANGE
    const vcDrawerOrder: Order = {
      ...baseOrderProps,
      id: 'ord-vc-drawer',
      category: 'VEHICLE_CHANGE',
      vehicle: {
        id: 'v-1',
        vehicleType: 'SUV_MUV',
        fuelType: 'DIESEL',
        transmission: 'AUTOMATIC',
        vehicleNumber: 'KL-07-VC-1001',
        makeAndModel: 'Toyota Fortuner',
      },
      secondaryVehicle: {
        id: 'v-2',
        vehicleType: 'SEDAN',
        fuelType: 'ELECTRIC',
        transmission: 'AUTOMATIC',
        vehicleNumber: 'KL-07-VC-2002',
        makeAndModel: 'Hyundai Ioniq 5',
      },
      categoryDetails: {
        category: 'VEHICLE_CHANGE',
        entityType: 'B2B',
        otpRequired: true,
        yardRuleRequired: true,
        vehicleChangeDetails: {
          primaryVehicle: {
            id: 'v-1',
            vehicleType: 'SUV_MUV',
            vehicleNumber: 'KL-07-VC-1001',
            makeAndModel: 'Toyota Fortuner',
          },
          secondaryVehicle: {
            id: 'v-2',
            vehicleType: 'SEDAN',
            vehicleNumber: 'KL-07-VC-2002',
            makeAndModel: 'Hyundai Ioniq 5',
          },
          yardRuleRequired: true,
          reportingAt: '2026-12-02T08:45:00.000Z',
          receiverName: 'Service Head',
          receiverPhone: '+919847000111',
          receiverEmail: null,
          additionalPhones: [],
          handoverChecklist: { keyHandoverConfirmed: true },
          keyHandoverConfirmed: true,
        },
      },
    }
    mockDetailOrder(vcDrawerOrder)

    rerender(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <OrderDetailDrawer
          order={vcDrawerOrder}
          linkedOrderId={null}
          isOpen
          onClose={vi.fn()}
          onAcceptOrder={vi.fn()}
          onRejectOrder={vi.fn()}
          onDispatchOrder={vi.fn()}
          onReassignDriver={vi.fn()}
        />
      </QueryClientProvider>,
    )

    expect(screen.getByText('Primary Vehicle')).toBeInTheDocument()
    expect(screen.getByText('Return / Swap Vehicle')).toBeInTheDocument()
    expect(screen.getByText('KL-07-VC-2002')).toBeInTheDocument()
    expect(screen.getByText('Vehicle Swap Handover')).toBeInTheDocument()
    expect(screen.getByText('Confirmed')).toBeInTheDocument()
  })

  it('displays secondary swap vehicle in AcceptOrderModal and DispatchDriverModal for VEHICLE_CHANGE', async () => {
    const vcOrder: Order = {
      ...baseOrderProps,
      id: 'ord-vc-modal',
      status: 'ACCEPTED',
      category: 'VEHICLE_CHANGE',
      vehicle: {
        vehicleType: 'SUV_MUV',
        vehicleNumber: 'KL-07-VC-1001',
        makeAndModel: 'Toyota Fortuner',
      },
      secondaryVehicle: {
        vehicleType: 'SEDAN',
        vehicleNumber: 'KL-07-VC-2002',
        makeAndModel: 'Hyundai Ioniq 5',
      },
    }

    server.use(
      http.get('/api/v1/staff/orders/:id/estimate', () =>
        HttpResponse.json({
          status: 'success',
          data: { orderId: vcOrder.id, hasEstimate: false, priceMasked: false, clientEstimate: null, driverPayoutEstimate: null },
        }),
      ),
      http.get('/api/v1/staff/orders/candidate-drivers', () =>
        HttpResponse.json({ status: 'success', data: { items: [] } }),
      ),
    )

    const { rerender } = renderWithQuery(
      <AcceptOrderModal order={vcOrder} isOpen onClose={vi.fn()} />,
    )

    await waitFor(() => {
      expect(screen.getByText(/KL-07-VC-2002 - Hyundai Ioniq 5/i)).toBeInTheDocument()
    })

    rerender(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DispatchDriverModal order={vcOrder} isOpen onClose={vi.fn()} />
      </QueryClientProvider>,
    )

    expect(screen.getByText(/KL-07-VC-2002 - Hyundai Ioniq 5/i)).toBeInTheDocument()
  })
})
