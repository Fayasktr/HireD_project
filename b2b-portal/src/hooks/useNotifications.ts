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

export function applyNotificationReadToCache(
  queryClient: ReturnType<typeof useQueryClient>,
  id: string
): void {
  queryClient.setQueriesData<CompanyNotificationListData>(
    { queryKey: QUERY_KEYS.notifications.root },
    (old) => {
      if (!old) return old;
      const target = old.notifications.find((n) => n.id === id);
      const wasUnread = target ? !(target.isMarkAsRead || target.isRead) : false;
      const nextUnreadCount = wasUnread ? Math.max(0, old.unreadCount - 1) : old.unreadCount;

      return {
        ...old,
        unreadCount: nextUnreadCount,
        notifications: old.notifications.map((n) =>
          n.id === id ? { ...n, isMarkAsRead: true, isRead: true } : n
        ),
      };
    }
  );

  // Specifically remove from ['companyNotifications', 'unread', ...] caches in real time
  queryClient.setQueriesData<CompanyNotificationListData>(
    { queryKey: ['companyNotifications', 'unread'] },
    (old) => {
      if (!old) return old;
      const existed = old.notifications.some((n) => n.id === id);
      return {
        ...old,
        totalCount: existed ? Math.max(0, old.totalCount - 1) : old.totalCount,
        unreadCount: existed ? Math.max(0, old.unreadCount - 1) : old.unreadCount,
        notifications: old.notifications.filter((n) => n.id !== id),
      };
    }
  );
}

export function applyAllNotificationsReadToCache(
  queryClient: ReturnType<typeof useQueryClient>
): void {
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

  queryClient.setQueriesData<CompanyNotificationListData>(
    { queryKey: ['companyNotifications', 'unread'] },
    (old) => {
      if (!old) return old;
      return {
        ...old,
        totalCount: 0,
        unreadCount: 0,
        notifications: [],
        hasMore: false,
      };
    }
  );
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => markCompanyNotificationReadApi(id),
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.notifications.root });
      applyNotificationReadToCache(queryClient, id);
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
      applyAllNotificationsReadToCache(queryClient);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.root });
    },
  });
}
