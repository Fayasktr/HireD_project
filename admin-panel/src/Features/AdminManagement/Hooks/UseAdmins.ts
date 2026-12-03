import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { adminApi } from '@/Features/AdminManagement/Api/AdminApi'
import { API_ERROR_CODES, HTTP_STATUS, LANDING_ROUTE } from '@/Lib/Constants'
import type {
  AdminListParams,
  CreateAdminPayload,
  UpdateAdminPayload,
  UpdateAdminStatusPayload,
} from '@/Features/AdminManagement/Types'
import type { ApiError } from '@/Lib/Http/Errors'

export function useAdmins(params: AdminListParams) {
  const navigate = useNavigate()

  return useQuery({
    queryKey: ['admins', params],
    queryFn: async () => {
      try {
        return await adminApi.getAdmins(params)
      } catch (err) {
        const apiErr = err as ApiError
        if (apiErr.code === API_ERROR_CODES.SUPER_ADMIN_REQUIRED || apiErr.status === HTTP_STATUS.FORBIDDEN) {
          navigate(LANDING_ROUTE, { replace: true })
        }
        throw err
      }
    },
    placeholderData: keepPreviousData,
  })
}

export function useAdminStats() {
  const statsQuery = useQuery({
    queryKey: ['admin-stats-summary'],
    queryFn: async () => {
      const [active, invited, inactive] = await Promise.all([
        adminApi.getAdmins({ status: 'ACTIVE', limit: 1 }),
        adminApi.getAdmins({ status: 'INVITED', limit: 1 }),
        adminApi.getAdmins({ status: 'INACTIVE', limit: 1 }),
      ])
      return {
        total: active.total + invited.total + inactive.total,
        active: active.total,
        invited: invited.total,
        inactive: inactive.total,
      }
    },
  })

  return {
    total: statsQuery.data?.total ?? 0,
    active: statsQuery.data?.active ?? 0,
    invited: statsQuery.data?.invited ?? 0,
    inactive: statsQuery.data?.inactive ?? 0,
    isLoading: statsQuery.isLoading,
  }
}

export function useCreateAdmin() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  return useMutation({
    mutationFn: (payload: CreateAdminPayload) => adminApi.createAdmin(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admins'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats-summary'] })
    },
    onError: (err: ApiError) => {
      if (err.code === API_ERROR_CODES.SUPER_ADMIN_REQUIRED || err.status === HTTP_STATUS.FORBIDDEN) {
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
      if (err.code === API_ERROR_CODES.SUPER_ADMIN_REQUIRED || err.status === HTTP_STATUS.FORBIDDEN) {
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
      queryClient.invalidateQueries({ queryKey: ['admin-stats-summary'] })
    },
    onError: (err: ApiError) => {
      if (err.code === API_ERROR_CODES.SUPER_ADMIN_REQUIRED || err.status === HTTP_STATUS.FORBIDDEN) {
        navigate(LANDING_ROUTE, { replace: true })
      }
    },
  })
}

