import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { RegionsApi } from '../Api/RegionsApi'
import type { ListRegionsQuery, CreateRegionPayload, UpdateRegionPayload } from '../Types'

export const REGIONS_QUERY_KEY = ['admin', 'regions'] as const

export function useRegionsQuery(params?: ListRegionsQuery) {
  return useQuery({
    queryKey: [...REGIONS_QUERY_KEY, params],
    queryFn: () => RegionsApi.getRegions(params),
    staleTime: 60 * 1000,
  })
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
