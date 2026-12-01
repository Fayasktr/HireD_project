import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  ReceiptText,
  RefreshCw,
} from 'lucide-react';
import { useCompanyTransactions } from '@/hooks/useTransactions';
import type {
  CompanyTransactionCategory,
  CompanyTransactionItem,
  CompanyTransactionType,
} from '@/services/transactionService';

function formatInr(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return `₹${Math.abs(num).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function formatCategoryLabel(category: CompanyTransactionCategory): string {
  switch (category) {
    case 'COMPANY_INVOICE_CHARGE':
      return 'Invoice Charge';
    case 'COMPANY_CREDIT_NOTE': return 'Credit note';
    case 'COMPANY_REFUND': return 'Bank refund';
    case 'COMPANY_SETTLEMENT':
      return 'Settlement Payment';
    default:
      return category.replace(/_/g, ' ');
  }
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const TransactionLedgerTab: React.FC = () => {
  const [typeFilter, setTypeFilter] = useState<'ALL' | CompanyTransactionType>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | CompanyTransactionCategory>('ALL');

  const queryFilters = useMemo(
    () => ({
      ...(typeFilter !== 'ALL' ? { type: typeFilter } : {}),
      ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
      limit: 20,
    }),
    [typeFilter, categoryFilter]
  );

  const {
    data,
    isLoading,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useCompanyTransactions(queryFilters);

  const pages = data?.pages ?? [];
  const transactions: CompanyTransactionItem[] = useMemo(
    () => pages.flatMap((p) => p.transactions ?? []),
    [pages]
  );
  const summary = pages[0]?.summary;
  const balance = pages[0]?.balance;

  return (
    <div className="space-y-4">
      {/* Ledger Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Billed (Debits)
          </p>
          <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
            {formatInr(summary?.debits ?? 0)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Total Settled (Credits)
          </p>
          <p className="text-lg font-bold text-emerald-700 mt-1 font-mono">
            {formatInr(summary?.credits ?? 0)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Net Movement
          </p>
          <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
            {Number(summary?.netMovement ?? 0) < 0 ? '-' : ''}
            {formatInr(summary?.netMovement ?? 0)}
          </p>
        </div>
        <div className="bg-[#FBF8FD] rounded-xl border border-[#E9D5F5] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6F2794]">
            Ledger Balance
          </p>
          <p className="text-lg font-bold text-[#6F2794] mt-1 font-mono">
            {Number(balance ?? 0) < 0 ? '-' : ''}
            {formatInr(balance ?? 0)}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5" role="group" aria-label="Transaction direction filter">
          {(['ALL', 'DEBIT', 'CREDIT'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                typeFilter === t
                  ? 'bg-[#6F2794] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t === 'ALL' ? 'All Entries' : t === 'DEBIT' ? 'Debits' : 'Credits'}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
        >
          <option value="ALL">All Categories</option>
          <option value="COMPANY_INVOICE_CHARGE">Invoice Charges</option>
          <option value="COMPANY_SETTLEMENT">Settlement Payments</option>
          <option value="COMPANY_CREDIT_NOTE">Credit Notes</option>
          <option value="COMPANY_REFUND">Bank Refunds</option>
        </select>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
            <Loader2 size={16} className="animate-spin text-[#6F2794]" />
            <span>Loading financial ledger...</span>
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 px-4 text-center">
            <p className="text-xs text-slate-600">Unable to load ledger transactions right now.</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RefreshCw size={12} />
              <span>Retry</span>
            </button>
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <ReceiptText size={28} className="mx-auto text-slate-300 mb-2" />
            <p className="text-sm font-semibold text-slate-700">No ledger transactions yet</p>
            <p className="text-xs text-slate-400 mt-1">
              Published statement charges and bank settlements will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Transaction ID</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Reference / UTR</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {transactions.map((tx) => {
                  const isCredit = tx.type === 'CREDIT';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {formatDateTime(tx.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-800 whitespace-nowrap">
                        {tx.transactionCode}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                            isCredit
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft size={11} />
                          ) : (
                            <ArrowUpRight size={11} />
                          )}
                          {formatCategoryLabel(tx.category)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                        {tx.description || '—'}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500 whitespace-nowrap">
                        {tx.utrNumber || tx.paymentMethod || '—'}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold whitespace-nowrap ${
                          isCredit ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {formatInr(tx.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {hasNextPage && (
          <div className="p-3 border-t border-slate-100 flex justify-center bg-slate-50/40">
            <button
              type="button"
              onClick={() => void fetchNextPage()}
              disabled={isFetchingNextPage}
              className="px-4 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#6F2794] disabled:opacity-50 cursor-pointer"
            >
              {isFetchingNextPage ? 'Loading more...' : 'Load more'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
