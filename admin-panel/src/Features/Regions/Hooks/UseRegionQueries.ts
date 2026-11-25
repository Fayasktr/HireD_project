import * as React from 'react'
import { useQuery, useMutation, useQueryClient, QueryClientContext, QueryClient } from '@tanstack/react-query'
import { RegionsApi } from '../Api/RegionsApi'
import type { ListRegionsQuery, CreateRegionPayload, UpdateRegionPayload } from '../Types'

export const REGIONS_QUERY_KEY = ['admin', 'regions'] as const

const fallbackQueryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
})

export function useRegionsQuery(params?: ListRegionsQuery) {
  return useQuery({
    queryKey: [...REGIONS_QUERY_KEY, params],
    queryFn: () => RegionsApi.getRegions(params),
    staleTime: 60 * 1000,
  })
}

/**
 * Safely queries regions without throwing if rendered outside a QueryClientProvider (e.g. in isolated component tests).
 */
export function useSafeRegionsQuery(params?: ListRegionsQuery) {
  const client = React.useContext(QueryClientContext)
  return useQuery(
    {
      queryKey: [...REGIONS_QUERY_KEY, params],
      queryFn: () => RegionsApi.getRegions(params),
      staleTime: 60 * 1000,
      enabled: Boolean(client),
    },
    client || fallbackQueryClient
  )
}

export function useRegionDetailsQuery(id?: string) {
  return useQuery({
    queryKey: [...REGIONS_QUERY_KEY, 'detail', id],
    queryFn: () => (id ? RegionsApi.getRegionById(id) : null),
    enabled: Boolean(id),
  })
}

export function useCreateRegionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateRegionPayload) => RegionsApi.createRegion(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: REGIONS_QUERY_KEY })
    },
  })
}

export function useUpdateRegionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateRegionPayload }) =>
      RegionsApi.updateRegion(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: REGIONS_QUERY_KEY })
    },
  })
}
