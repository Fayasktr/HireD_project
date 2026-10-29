import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { profileApi } from '../Api/ProfileApi'
import type {
  CreateZonePayload,
  ZoneStatus,
  UpdateContactPayload,
  CreateLocationPayload,
  UpdateLocationPayload,
  UpdatePointOfContactPayload,
} from '../Types'

export const PROFILE_QUERY_KEYS = {
  profile: ['admin-profile'] as const,
  locations: ['superadmin-profile', 'locations'] as const,
  pointOfContact: ['superadmin-profile', 'point-of-contact'] as const,
}

// --- Official Profile Queries & Mutations ---

export function useAdminProfileQuery() {
  return useQuery({
    queryKey: PROFILE_QUERY_KEYS.profile,
    queryFn: () => profileApi.getProfile(),
    staleTime: 30_000,
  })
}

export function useAddZoneMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateZonePayload) => profileApi.addZone(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.profile })
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.locations })
    },
  })
}

export function useUpdateZoneStatusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ zoneId, status }: { zoneId: string; status: ZoneStatus }) =>
      profileApi.updateZoneStatus(zoneId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.profile })
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.locations })
    },
  })
}

export function useUpdateContactMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateContactPayload) => profileApi.updateContact(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.profile })
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.pointOfContact })
    },
  })
}

// --- Existing Location & Point of Contact Query Helpers ---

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
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.profile })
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
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.profile })
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.locations })
    },
  })
}

export function useDeleteLocationMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => profileApi.deleteLocation(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.profile })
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
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.profile })
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEYS.pointOfContact })
    },
  })
}
