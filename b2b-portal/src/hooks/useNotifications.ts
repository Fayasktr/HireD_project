import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/config/queryKeys';
import { useAuthStore } from '@/store/useAuthStore';
import {
  getCompanyNotificationsApi,
  markAllCompanyNotificationsReadApi,
  markCompanyNotificationReadApi,
  type CompanyNotificationListData,
} from '@/services/notificationService';

export function useCompanyNotifications(
  filter: 'all' | 'unread' = 'all',
  limit = 20
) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery<CompanyNotificationListData>({
    queryKey: QUERY_KEYS.notifications.list(filter, accessToken),
    queryFn: ({ signal }) => getCompanyNotificationsApi({ filter, page: 1, limit }, signal),
    enabled: Boolean(accessToken),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
    refetchOnWindowFocus: true,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => markCompanyNotificationReadApi(id),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.notifications.root });
      queryClient.setQueriesData<CompanyNotificationListData>(
        { queryKey: QUERY_KEYS.notifications.root },
        (old) => {
          if (!old) return old;
          const target = old.notifications.find((n) => n.id === id);
          const wasUnread = target ? !(target.isMarkAsRead || target.isRead) : false;
          return {
            ...old,
            unreadCount: wasUnread ? Math.max(0, old.unreadCount - 1) : old.unreadCount,
            notifications: old.notifications.map((n) =>
              n.id === id ? { ...n, isMarkAsRead: true, isRead: true } : n
            ),
          };
        }
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.root });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => markAllCompanyNotificationsReadApi(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.notifications.root });
      queryClient.setQueriesData<CompanyNotificationListData>(
        { queryKey: QUERY_KEYS.notifications.root },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            unreadCount: 0,
            notifications: old.notifications.map((n) => ({
              ...n,
              isMarkAsRead: true,
              isRead: true,
            })),
          };
        }
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.root });
    },
  });
}
