/**
 * useCompanyStatements.ts — Enterprise React Query hook for Company Invoices & Statements.
 * Prevents duplicate network requests in React StrictMode through request deduplication
 * and query caching.
 */
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import {
  listCompanyStatements,
  type ListStatementsQuery,
} from '../services/statementService';

export function useCompanyStatements(params: ListStatementsQuery = {}) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery({
    queryKey: [
      'companyStatements',
      params.month || 'all',
      params.page || 1,
      params.limit || 100,
      accessToken,
    ],
    queryFn: async () => {
      return listCompanyStatements(params);
    },
    enabled: Boolean(accessToken),
    staleTime: 30 * 1000,
    gcTime: 5 * 60 * 1000,
  });
}

