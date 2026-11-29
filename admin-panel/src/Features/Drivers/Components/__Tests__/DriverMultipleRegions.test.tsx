import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DriversTable } from '../DriversTable'
import { DriverDetailDrawer } from '../DriverDetailDrawer'
import { DriverOnboardingTable } from '../DriverOnboardingTable'
import { DriverOnboardingDrawer } from '../DriverOnboardingDrawer'
import { DriverLeadsTable } from '../DriverLeadsTable'
import { getDriverRegionNames, formatDriverRegions } from '../../Utils/DriverRegionUtils'
import type { Driver } from '../../Types'

const { mockAvailableRegions } = vi.hoisted(() => ({
  mockAvailableRegions: [
    { id: '11111111-1111-4111-8111-111111111111', name: 'NCR', code: 'NCR' },
    { id: '22222222-2222-4222-8222-222222222222', name: 'Mumbai', code: 'BOM' },
    { id: '33333333-3333-4333-8333-333333333333', name: 'Bengaluru', code: 'BLR' },
  ],
}))

vi.mock('@/Features/Regions/Hooks/UseRegionQueries', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/Features/Regions/Hooks/UseRegionQueries')>()
  return {
    ...actual,
    REGIONS_QUERY_KEY: ['admin', 'regions'],
    useRegionsQuery: () => ({
      data: { items: mockAvailableRegions, total: 3 },
      isLoading: false,
    }),
    useSafeRegionsQuery: () => ({
      data: { items: mockAvailableRegions, total: 3 },
      isLoading: false,
    }),
  }
})

describe('Driver Multiple Regions Display in Admin Panel', () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })

  const multiRegionDriver: Driver = {
    id: 'drv-multi-1',
    driverCode: 'DRV-9001',
    fullName: 'Vikram Seth',
    phone: '9876543210',
    email: 'vikram@example.com',
    status: 'ACTIVE',
    rating: 4.9,
    totalTrips: 45,
    walletBalance: 8500,
    vehicleType: 'Car',
    assignedRegions: [
      '11111111-1111-4111-8111-111111111111',
      '22222222-2222-4222-8222-222222222222',
    ],
    regionId: '11111111-1111-4111-8111-111111111111',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }

  const singleRegionDriver: Driver = {
    id: 'drv-single-1',
    driverCode: 'DRV-9002',
    fullName: 'Rahul Sharma',
    phone: '9876543211',
    email: 'rahul@example.com',
    status: 'ACTIVE',
    rating: 4.8,
    totalTrips: 20,
    walletBalance: 4500,
    vehicleType: 'Car',
    assignedRegions: ['33333333-3333-4333-8333-333333333333'],
    regionId: '33333333-3333-4333-8333-333333333333',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }

  const onboardingApplicant: Driver = {
    ...singleRegionDriver,
    status: 'PENDING_REVIEW',
    zone: 'Bengaluru',
    preferredZones: ['Bengaluru', 'Mysuru'],
  }

  describe('DriverRegionUtils', () => {
    it('resolves multiple region IDs to proper names', () => {
      const names = getDriverRegionNames(multiRegionDriver, mockAvailableRegions)
      expect(names).toEqual(['NCR', 'Mumbai'])
    })

    it('handles comma-separated zones and resolves multiple names', () => {
      const driverWithCommaZone: Partial<Driver> = {
        zone: 'Mumbai, Bengaluru',
      }
      const names = getDriverRegionNames(driverWithCommaZone, mockAvailableRegions)
      expect(names).toEqual(['Mumbai', 'Bengaluru'])
    })

    it('formats multiple regions into a clean comma-separated string', () => {
      const formatted = formatDriverRegions(multiRegionDriver, mockAvailableRegions)
      expect(formatted).toBe('NCR, Mumbai')
    })
  })

  describe('DriversTable', () => {
    it('displays multiple operating regions for multi-region driver', () => {
      render(
        <QueryClientProvider client={queryClient}>
          <DriversTable
            drivers={[multiRegionDriver]}
            isLoading={false}
            onSelectDriver={vi.fn()}
          />
        </QueryClientProvider>
      )

      expect(screen.getByText('Operating Regions')).toBeInTheDocument()
      expect(screen.getByText('NCR')).toBeInTheDocument()
      expect(screen.getByText('Mumbai')).toBeInTheDocument()
    })

    it('displays operating regions label for single-region driver', () => {
      render(
        <QueryClientProvider client={queryClient}>
          <DriversTable
            drivers={[singleRegionDriver]}
            isLoading={false}
            onSelectDriver={vi.fn()}
          />
        </QueryClientProvider>
      )

      expect(screen.getByText('Operating Regions')).toBeInTheDocument()
      expect(screen.getByText('Bengaluru')).toBeInTheDocument()
    })
  })

  describe('DriverDetailDrawer', () => {
    it('displays all selected operating regions in detail drawer', () => {
      render(
        <QueryClientProvider client={queryClient}>
          <DriverDetailDrawer
            driver={multiRegionDriver}
            isOpen={true}
            onClose={vi.fn()}
          />
        </QueryClientProvider>
      )

      expect(screen.getByText(/2 region\(s\) selected/i)).toBeInTheDocument()
      const ncrElements = screen.getAllByText('NCR')
      expect(ncrElements.length).toBeGreaterThanOrEqual(1)
      const mumbaiElements = screen.getAllByText('Mumbai')
      expect(mumbaiElements.length).toBeGreaterThanOrEqual(1)
    })
  })

  describe('DriverOnboardingTable', () => {
    it('displays multiple operating regions for applicant with multiple regions', () => {
      render(
        <QueryClientProvider client={queryClient}>
          <DriverOnboardingTable
            drivers={[onboardingApplicant]}
            isLoading={false}
            onSelectDriver={vi.fn()}
          />
        </QueryClientProvider>
      )

      expect(screen.getByText('Operating Regions')).toBeInTheDocument()
      expect(screen.getByText('Bengaluru')).toBeInTheDocument()
      expect(screen.getByText('Mysuru')).toBeInTheDocument()
    })
  })

  describe('DriverOnboardingDrawer', () => {
    it('displays multiple operating regions in onboarding drawer', () => {
      render(
        <QueryClientProvider client={queryClient}>
          <DriverOnboardingDrawer
            driver={onboardingApplicant}
            isOpen={true}
            onClose={vi.fn()}
          />
        </QueryClientProvider>
      )

      expect(screen.getByText('Operating Regions')).toBeInTheDocument()
      expect(screen.getByText('Bengaluru')).toBeInTheDocument()
      expect(screen.getByText('Mysuru')).toBeInTheDocument()
    })
  })

  describe('DriverLeadsTable', () => {
    it('displays multiple operating regions in leads table', () => {
      render(
        <QueryClientProvider client={queryClient}>
          <DriverLeadsTable
            drivers={[multiRegionDriver]}
            isLoading={false}
            onSelectDriver={vi.fn()}
          />
        </QueryClientProvider>
      )

      expect(screen.getByText('NCR')).toBeInTheDocument()
      expect(screen.getByText('Mumbai')).toBeInTheDocument()
    })
  })
})
