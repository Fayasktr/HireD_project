import { useInfiniteQuery } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/config/queryKeys';
import { useAuthStore } from '@/store/useAuthStore';
import {
  getCompanyTransactionsApi,
  type CompanyLedgerPage,
  type GetCompanyTransactionsParams,
} from '@/services/transactionService';

export type CompanyTransactionFilters = Omit<GetCompanyTransactionsParams, 'cursor'>;

export function useCompanyTransactions(filters: CompanyTransactionFilters = {}) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useInfiniteQuery<CompanyLedgerPage>({
    queryKey: QUERY_KEYS.transactions.list(filters, accessToken),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      getCompanyTransactionsApi(
        {
          ...filters,
          cursor: typeof pageParam === 'string' ? pageParam : undefined,
        },
        signal
      ),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(accessToken),
    staleTime: 30_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
