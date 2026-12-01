import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { b2cApi } from '../Api/B2CApi'
import { TRIP_QUERY_KEYS } from './UseTripQueries'
import type {
  CreateB2CPackageInput,
  UpdateB2CPackageInput,
  CreateB2CTripInput,
} from '../Types'

export const B2C_QUERY_KEYS = {
  all: ['b2c'] as const,
  packages: (includeInactive?: boolean) => [...B2C_QUERY_KEYS.all, 'packages', { includeInactive }] as const,
  trips: (page?: number, limit?: number) => [...B2C_QUERY_KEYS.all, 'trips', { page, limit }] as const,
  otpLink: (tripId: string) => [...B2C_QUERY_KEYS.all, 'otp-link', tripId] as const,
}

export function useB2CPackages(includeInactive = false, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: B2C_QUERY_KEYS.packages(includeInactive),
    queryFn: () => b2cApi.listPackages(includeInactive),
    enabled: options?.enabled ?? true,
  })
}

export function useCreateB2CPackage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateB2CPackageInput) => b2cApi.createPackage(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...B2C_QUERY_KEYS.all, 'packages'] })
    },
  })
}

export function useUpdateB2CPackage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateB2CPackageInput }) =>
      b2cApi.updatePackage(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...B2C_QUERY_KEYS.all, 'packages'] })
    },
  })
}

export function useCreateB2CTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateB2CTripInput) => b2cApi.createB2CTrip(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: [...B2C_QUERY_KEYS.all, 'trips'] })
    },
  })
}

export function useB2CTrips(page = 1, limit = 20) {
  return useQuery({
    queryKey: B2C_QUERY_KEYS.trips(page, limit),
    queryFn: () => b2cApi.listB2CTrips(page, limit),
  })
}

export function useB2COtpLink(tripId: string | null, enabled = true) {
  return useQuery({
    queryKey: B2C_QUERY_KEYS.otpLink(tripId || ''),
    queryFn: () => (tripId ? b2cApi.getOtpLink(tripId) : null),
    enabled: Boolean(tripId) && enabled,
  })
}

export function useGenerateB2CInvoice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (tripId: string) => b2cApi.generateInvoice(tripId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: [...B2C_QUERY_KEYS.all, 'trips'] })
    },
  })
}
