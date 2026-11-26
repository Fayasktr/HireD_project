import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { notificationApi } from '../Api/NotificationApi'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import type { ListNotificationsParams, NotificationListResponse, MarkNotificationReadResult } from '../Types'

export const NOTIFICATION_QUERY_KEYS = {
  all: ['staff-notifications'] as const,
  list: (params?: ListNotificationsParams) => ['staff-notifications', 'list', params] as const,
  unread: (params?: { page?: number; limit?: number }) => ['staff-notifications', 'unread', params] as const,
}

export function useNotifications(params?: ListNotificationsParams) {
  const admin = useAuthStore((s) => s.admin)
  const isAuthenticated = Boolean(admin)

  return useQuery({
    queryKey: NOTIFICATION_QUERY_KEYS.list(params),
    queryFn: () => notificationApi.getNotifications(params),
    enabled: isAuthenticated,
    refetchInterval: 30000,
    staleTime: 10000,
  })
}

export function useUnreadNotifications(params?: { page?: number; limit?: number }) {
  const admin = useAuthStore((s) => s.admin)
  const isAuthenticated = Boolean(admin)

  return useQuery({
    queryKey: NOTIFICATION_QUERY_KEYS.unread(params),
    queryFn: () => notificationApi.getUnreadNotifications(params),
    enabled: isAuthenticated,
    refetchInterval: 30000,
    staleTime: 10000,
  })
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (idOrIds: string | string[]) => {
      const ids = Array.isArray(idOrIds) ? idOrIds : [idOrIds]
      if (ids.length === 0) return { id: '', isMarkAsRead: true, readAt: new Date().toISOString() }
      if (ids.length === 1) {
        return notificationApi.markNotificationRead(ids[0])
      }
      const results = await Promise.allSettled(
        ids.map((id) => notificationApi.markNotificationRead(id))
      )
      const firstSuccess = results.find(
        (r): r is PromiseFulfilledResult<MarkNotificationReadResult> => r.status === 'fulfilled'
      )
      return firstSuccess
        ? firstSuccess.value
        : { id: ids[0], isMarkAsRead: true, readAt: new Date().toISOString() }
    },
    onMutate: async (idOrIds: string | string[]) => {
      const targetIds = new Set(Array.isArray(idOrIds) ? idOrIds : [idOrIds])
      await queryClient.cancelQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all })

      const previousQueries = queryClient.getQueriesData<NotificationListResponse>({
        queryKey: NOTIFICATION_QUERY_KEYS.all,
      })

      const now = new Date().toISOString()
      queryClient.setQueriesData<NotificationListResponse>(
        { queryKey: NOTIFICATION_QUERY_KEYS.all },
        (old) => {
          if (!old) return old
          const updatedNotifications = (old.notifications || []).map((n) =>
            targetIds.has(n.id)
              ? {
                  ...n,
                  isMarkAsRead: true,
                  isRead: true,
                  readAt: n.readAt || now,
                }
              : n
          )
          const newUnreadCount = Math.max(
            0,
            updatedNotifications.filter((n) => !n.isMarkAsRead && !n.isRead).length
          )

          return {
            ...old,
            unreadCount: newUnreadCount,
            notifications: updatedNotifications,
          }
        }
      )

      return { previousQueries }
    },
    onError: (_err, _vars, context) => {
      if (context?.previousQueries) {
        context.previousQueries.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data)
        })
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all })
    },
  })
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => notificationApi.markAllNotificationsRead(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all })

      const previousQueries = queryClient.getQueriesData<NotificationListResponse>({
        queryKey: NOTIFICATION_QUERY_KEYS.all,
      })

      const now = new Date().toISOString()
      queryClient.setQueriesData<NotificationListResponse>(
        { queryKey: NOTIFICATION_QUERY_KEYS.all },
        (old) => {
          if (!old) return old
          return {
            ...old,
            unreadCount: 0,
            notifications: (old.notifications || []).map((n) => ({
              ...n,
              isMarkAsRead: true,
              isRead: true,
              readAt: n.readAt || now,
            })),
          }
        }
      )

      return { previousQueries }
    },
    onError: (_err, _vars, context) => {
      if (context?.previousQueries) {
        context.previousQueries.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data)
        })
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all })
    },
  })
}
