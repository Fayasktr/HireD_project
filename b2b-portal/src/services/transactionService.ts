import { API_ENDPOINTS } from '@/constants/apiEndpoints';
import { apiClient } from './api/apiClient';

export type CompanyTransactionType = 'CREDIT' | 'DEBIT';

export type CompanyTransactionCategory =
  | 'COMPANY_INVOICE_CHARGE'
  | 'COMPANY_SETTLEMENT'
  | 'COMPANY_CREDIT_NOTE'
  | 'COMPANY_REFUND'
  | string;

export interface CompanyTransactionItem {
  id: string;
  transactionCode: string;
  type: CompanyTransactionType;
  category: CompanyTransactionCategory;
  amount: string | number;
  currency: string;
  referenceType?: string | null;
  referenceId?: string | null;
  description?: string | null;
  createdAt: string;
  utrNumber?: string | null;
  paymentMethod?: string | null;
  reversalOfId?: string | null;
}

export interface CompanyLedgerSummary {
  credits: string;
  debits: string;
  netMovement: string;
  currency: string;
}

export interface CompanyLedgerPage {
  transactions: CompanyTransactionItem[];
  total: number;
  nextCursor: string | null;
  summary: CompanyLedgerSummary;
  balance: string | null;
}

export interface GetCompanyTransactionsParams {
  type?: CompanyTransactionType;
  category?: CompanyTransactionCategory;
  fromDate?: string;
  toDate?: string;
  cursor?: string;
  limit?: number;
}

interface TransactionsApiEnvelope {
  success?: boolean;
  status?: string;
  data: CompanyLedgerPage;
}

/**
 * Fetch cursor-paginated financial ledger transactions for the authenticated company.
 * GET /api/v1/company/transactions
 */
export async function getCompanyTransactionsApi(
  params: GetCompanyTransactionsParams = {},
  signal?: AbortSignal
): Promise<CompanyLedgerPage> {
  const search = new URLSearchParams();
  if (params.type) search.set('type', params.type);
  if (params.category) search.set('category', params.category);
  if (params.fromDate) search.set('fromDate', params.fromDate);
  if (params.toDate) search.set('toDate', params.toDate);
  if (params.cursor) search.set('cursor', params.cursor);
  search.set('limit', String(params.limit ?? 20));

  const qs = search.toString();
  const url = `${API_ENDPOINTS.TRANSACTIONS.BASE}${qs ? `?${qs}` : ''}`;

  const res = await apiClient.get<TransactionsApiEnvelope | CompanyLedgerPage>(url, {
    requiresAuth: true,
    signal,
  });

  const payload =
    res && typeof res === 'object' && 'data' in res && res.data
      ? (res.data as CompanyLedgerPage)
      : (res as CompanyLedgerPage);

  return (
    payload ?? {
      transactions: [],
      total: 0,
      nextCursor: null,
      summary: { credits: '0', debits: '0', netMovement: '0', currency: 'INR' },
      balance: '0',
    }
  );
}
