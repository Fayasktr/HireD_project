/**
 * useSpendingAnalytics Hook
 * React Query hook providing cached, self-healing corporate spending and trip volume metrics.
 */
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { QUERY_KEYS } from '../config/queryKeys';
import { getCompanySpendingAnalyticsApi } from '../services/spendingAnalyticsService';
import type { SpendingTimeframe, SpendingAnalyticsResponse } from '../types/spendingAnalytics.types';

export function useSpendingAnalytics(timeframe: SpendingTimeframe = 'day', date?: string) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery<SpendingAnalyticsResponse, Error>({
    queryKey: QUERY_KEYS.dashboard.analytics(timeframe, date, accessToken),
    queryFn: () => getCompanySpendingAnalyticsApi(timeframe, date),
    staleTime: Infinity,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
