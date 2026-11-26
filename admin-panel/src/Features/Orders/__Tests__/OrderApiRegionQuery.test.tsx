import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { orderApi } from '@/Features/Orders/Api/OrderApi'
import { useOrders } from '@/Features/Orders/Hooks/UseOrderQueries'
import { ORDER_ENDPOINTS } from '@/Features/Orders/Api/Endpoints'
import { httpClient } from '@/Lib/Http/Client'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useRegionStore } from '@/Store/UseRegionStore'
import type { OrderListParams } from '@/Features/Orders/Types'

const REGION_MUMBAI_UUID = '33333333-3333-4333-8333-333333333333'

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('Admin Orders region query parameter alignment', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    useRegionStore.setState({ selectedRegions: [] })
    useAuthStore.setState({
      status: 'authenticated',
      accessToken: 'test-token',
      admin: {
        id: 'sa-1',
        email: 'super@hired.com',
        name: 'Super Admin',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
      },
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('omits unrecognized regions/region params and preserves valid regionId UUID in orderApi.getOrders', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValue({
      data: {
        status: 'success',
        data: { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
      },
    } as never)

    const legacyInput = {
      page: 1,
      limit: 10,
      regions: 'Bengaluru,Mumbai',
      region: 'Bengaluru',
      regionId: ` ${REGION_MUMBAI_UUID} `,
    } as unknown as OrderListParams

    await orderApi.getOrders(legacyInput)

    expect(getSpy).toHaveBeenCalledWith(ORDER_ENDPOINTS.TRIAGE, {
      params: {
        page: 1,
        limit: 10,
        regionId: REGION_MUMBAI_UUID,
      },
    })
  })

  it('drops non-UUID regionId strings before calling backend strict schema', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValue({
      data: {
        status: 'success',
        data: { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
      },
    } as never)

    await orderApi.getOrders({
      page: 1,
      limit: 10,
      regionId: 'Mumbai',
    })

    expect(getSpy).toHaveBeenCalledWith(ORDER_ENDPOINTS.TRIAGE, {
      params: { page: 1, limit: 10 },
    })
  })

  it('never injects regions query param from useOrders when all or multiple regions are selected', async () => {
    const getSpy = vi.spyOn(httpClient, 'get').mockResolvedValue({
      data: {
        status: 'success',
        data: { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
      },
    } as never)

    const { result } = renderHook(() => useOrders({ page: 1, limit: 10 }), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const ordersCalls = getSpy.mock.calls.filter(([url]) => url === ORDER_ENDPOINTS.TRIAGE)
    expect(ordersCalls.length).toBeGreaterThan(0)
    const sentParams = (ordersCalls[ordersCalls.length - 1][1] as { params?: Record<string, unknown> })?.params
    expect(sentParams).not.toHaveProperty('regions')
    expect(sentParams).not.toHaveProperty('region')
    expect(sentParams).toEqual({ page: 1, limit: 10 })
  })

  it('resolves a single selected region name to regionId UUID in useOrders', async () => {
    useRegionStore.setState({ selectedRegions: ['Mumbai'] })

    const getSpy = vi.spyOn(httpClient, 'get').mockImplementation(async (url: string) => {
      if (url.includes('/regions')) {
        return {
          data: {
            data: {
              items: [
                { id: '11111111-1111-4111-8111-111111111111', name: 'Bengaluru', code: 'BLR', isActive: true },
                { id: REGION_MUMBAI_UUID, name: 'Mumbai', code: 'MUM', isActive: true },
              ],
            },
          },
        } as never
      }
      return {
        data: {
          status: 'success',
          data: { items: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
        },
      } as never
    })

    const { result } = renderHook(() => useOrders({ page: 1, limit: 10 }), {
      wrapper: createWrapper(),
    })

    await waitFor(() => {
      const ordersCalls = getSpy.mock.calls.filter(([url]) => url === ORDER_ENDPOINTS.TRIAGE)
      const lastCallParams = (ordersCalls[ordersCalls.length - 1]?.[1] as { params?: Record<string, unknown> })?.params
      expect(lastCallParams).toEqual({ page: 1, limit: 10, regionId: REGION_MUMBAI_UUID })
      expect(result.current.isSuccess).toBe(true)
    })
  })
})
