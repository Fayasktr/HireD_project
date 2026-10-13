import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { adminApi } from '@/features/admin-management/api/adminApi'
import { LANDING_ROUTE } from '@/lib/constants'
import type {
  AdminListParams,
  CreateAdminPayload,
  UpdateAdminPayload,
  UpdateAdminStatusPayload,
} from '@/features/admin-management/types'
import type { ApiError } from '@/lib/http/errors'

export function useAdmins(params: AdminListParams) {
  const navigate = useNavigate()

  return useQuery({
    queryKey: ['admins', params],
    queryFn: async () => {
      try {
        return await adminApi.getAdmins(params)
      } catch (err) {
        const apiErr = err as ApiError
        if (apiErr.code === 'SUPER_ADMIN_REQUIRED' || apiErr.status === 403) {
          navigate(LANDING_ROUTE, { replace: true })
        }
        throw err
      }
    },
    placeholderData: keepPreviousData,
  })
}

export function useAdminStats() {
  const totalQuery = useQuery({
    queryKey: ['admins', 'stats', 'total'],
    queryFn: () => adminApi.getAdmins({ limit: 1 }),
    staleTime: 30000,
  })

  const activeQuery = useQuery({
    queryKey: ['admins', 'stats', 'active'],
    queryFn: () => adminApi.getAdmins({ status: 'ACTIVE', limit: 1 }),
    staleTime: 30000,
  })

  const inactiveQuery = useQuery({
    queryKey: ['admins', 'stats', 'inactive'],
    queryFn: () => adminApi.getAdmins({ status: 'INACTIVE', limit: 1 }),
    staleTime: 30000,
  })

  return {
    total: totalQuery.data?.total ?? 0,
    active: activeQuery.data?.total ?? 0,
    inactive: inactiveQuery.data?.total ?? 0,
    isLoading: totalQuery.isLoading || activeQuery.isLoading || inactiveQuery.isLoading,
  }
}

export function useCreateAdmin() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: (payload: CreateAdminPayload) => adminApi.createAdmin(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] })
    },
    onError: (err: ApiError) => {
      if (err.code === 'SUPER_ADMIN_REQUIRED' || err.status === 403) {
        navigate(LANDING_ROUTE, { replace: true })
      }
    },
  })
}

export function useUpdateAdmin() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateAdminPayload }) =>
      adminApi.updateAdmin(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] })
    },
    onError: (err: ApiError) => {
      if (err.code === 'SUPER_ADMIN_REQUIRED' || err.status === 403) {
        navigate(LANDING_ROUTE, { replace: true })
      }
    },
  })
}

export function useUpdateAdminStatus() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateAdminStatusPayload }) =>
      adminApi.updateAdminStatus(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] })
    },
    onError: (err: ApiError) => {
      if (err.code === 'SUPER_ADMIN_REQUIRED' || err.status === 403) {
        navigate(LANDING_ROUTE, { replace: true })
      }
    },
  })
}

export function useResetAdminPassword() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: (id: string) => adminApi.resetAdminPassword(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] })
    },
    onError: (err: ApiError) => {
      if (err.code === 'SUPER_ADMIN_REQUIRED' || err.status === 403) {
        navigate(LANDING_ROUTE, { replace: true })
      }
    },
  })
}
