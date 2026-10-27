import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { profileApi } from '../Api/ProfileApi'
import type {
  CreateLocationPayload,
  UpdateLocationPayload,
  UpdatePointOfContactPayload,
} from '../Types'

export const PROFILE_QUERY_KEYS = {
  locations: ['superadmin-profile', 'locations'] as const,
  pointOfContact: ['superadmin-profile', 'point-of-contact'] as const,
}

export function useOperatingLocationsQuery() {
  return useQuery({
    queryKey: PROFILE_QUERY_KEYS.locations,
    queryFn: () => profileApi.getLocations(),
    staleTime: 30_000,
  })
}

export function useCreateLocationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateLocationPayload) => profileApi.createLocation(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.locations })
    },
  })
}

export function useUpdateLocationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateLocationPayload }) =>
      profileApi.updateLocation(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.locations })
    },
  })
}

export function useDeleteLocationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => profileApi.deleteLocation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.locations })
    },
  })
}

export function usePointOfContactQuery() {
  return useQuery({
    queryKey: PROFILE_QUERY_KEYS.pointOfContact,
    queryFn: () => profileApi.getPointOfContact(),
    staleTime: 30_000,
  })
}

export function useUpdatePointOfContactMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdatePointOfContactPayload) => profileApi.updatePointOfContact(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.pointOfContact })
    },
  })
}
