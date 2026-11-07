import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { DashboardRecentOrders } from '../Components/DashboardRecentOrders'
import type { Order } from '@/Features/Orders/Types'

const mockOrder = (overrides: Partial<Order>): Order => ({
  id: 'ord-1',
  orderCode: 'ORD-261030-0001',
  companyId: 'comp-1',
  companyName: 'Acme Corp',
  status: 'COMPLETED',
  source: 'B2B_PORTAL',
  pickupAddress: 'Koramangala, Bangalore',
  pickupLatitude: 12.9352,
  pickupLongitude: 77.6245,
  dropAddress: 'Indiranagar, Bangalore',
  dropLatitude: 12.9784,
  dropLongitude: 77.6408,
  vehicleNeeded: 'SEDAN',
  goodsType: 'Electronics',
  cargoWeightKg: 10,
  distanceKm: 12.5,
  etaMinutes: 35,
  scheduledDate: '2026-10-30',
  scheduledTime: '10:00',
  createdAt: '2026-10-30T10:00:00Z',
  updatedAt: '2026-10-30T10:00:00Z',
  ...overrides,
})

describe('DashboardRecentOrders', () => {
  it('renders COMPLETED order badge with emerald styling, not red/rose', () => {
    const orders: Order[] = [
      mockOrder({
        id: 'ord-completed',
        orderCode: 'ORD-261030-0001',
        status: 'COMPLETED',
      }),
    ]

    render(
      <MemoryRouter>
        <DashboardRecentOrders orders={orders} />
      </MemoryRouter>
    )

    const badge = screen.getByText('COMPLETED').parentElement
    expect(badge).toBeInTheDocument()
    expect(badge).toHaveClass('text-emerald-700')
    expect(badge).toHaveClass('bg-emerald-50')
    expect(badge).not.toHaveClass('text-rose-700')
    expect(badge).not.toHaveClass('bg-rose-50')
  })

  it('renders RECEIVED order badge with amber styling', () => {
    const orders: Order[] = [
      mockOrder({
        id: 'ord-received',
        orderCode: 'ORD-261030-0003',
        status: 'RECEIVED',
      }),
    ]

    render(
      <MemoryRouter>
        <DashboardRecentOrders orders={orders} />
      </MemoryRouter>
    )

    const badge = screen.getByText('RECEIVED').parentElement
    expect(badge).toBeInTheDocument()
    expect(badge).toHaveClass('text-amber-700')
    expect(badge).toHaveClass('bg-amber-50')
  })

  it('renders REJECTED or CANCELLED order badge with rose/red styling', () => {
    const orders: Order[] = [
      mockOrder({
        id: 'ord-rejected',
        orderCode: 'ORD-261030-0004',
        status: 'REJECTED',
      }),
    ]

    render(
      <MemoryRouter>
        <DashboardRecentOrders orders={orders} />
      </MemoryRouter>
    )

    const badge = screen.getByText('REJECTED').parentElement
    expect(badge).toBeInTheDocument()
    expect(badge).toHaveClass('text-rose-700')
    expect(badge).toHaveClass('bg-rose-50')
  })
})
